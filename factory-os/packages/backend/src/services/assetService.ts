import type { PoolClient } from "pg";

// ── Assets ──

export async function createAsset(
  db: PoolClient,
  tenantId: string,
  input: { name: string; assetType?: string; location?: string; serialNumber?: string; metadata?: Record<string, unknown> },
) {
  const { rows } = await db.query(
    `INSERT INTO assets (tenant_id, name, asset_type, location, serial_number, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [tenantId, input.name, input.assetType ?? null, input.location ?? null, input.serialNumber ?? null, input.metadata ? JSON.stringify(input.metadata) : "{}"],
  );
  return rows[0];
}

export async function getAssets(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT a.*,
            (SELECT COUNT(*)::int FROM maintenance_schedules ms WHERE ms.asset_id = a.id AND ms.tenant_id = a.tenant_id AND ms.is_active = true AND ms.next_due_at <= now()) AS overdue_maintenance_count
     FROM assets a
     WHERE a.tenant_id = $1
     ORDER BY a.name ASC`,
    [tenantId],
  );
  return rows;
}

export async function getAssetById(db: PoolClient, tenantId: string, id: string) {
  const { rows } = await db.query(
    `SELECT * FROM assets WHERE id = $1 AND tenant_id = $2`,
    [id, tenantId],
  );
  return rows[0] ?? null;
}

export async function updateAssetStatus(db: PoolClient, tenantId: string, id: string, status: string) {
  const { rows } = await db.query(
    `UPDATE assets SET status = $1 WHERE id = $2 AND tenant_id = $3 RETURNING *`,
    [status, id, tenantId],
  );
  return rows[0] ?? null;
}

// ── Maintenance Schedules ──

export async function createMaintenanceSchedule(
  db: PoolClient,
  tenantId: string,
  assetId: string,
  input: { title: string; description?: string; frequencyType: string; frequencyValue: number; checklist?: unknown[] },
) {
  const { rows } = await db.query(
    `INSERT INTO maintenance_schedules (tenant_id, asset_id, title, description, frequency_type, frequency_value, checklist, next_due_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now() + ($6 || ' days')::interval)
     RETURNING *`,
    [tenantId, assetId, input.title, input.description ?? null, input.frequencyType, input.frequencyValue, input.checklist ? JSON.stringify(input.checklist) : "[]"],
  );
  return rows[0];
}

export async function getSchedulesForAsset(db: PoolClient, tenantId: string, assetId: string) {
  const { rows } = await db.query(
    `SELECT * FROM maintenance_schedules
     WHERE tenant_id = $1 AND asset_id = $2
     ORDER BY next_due_at ASC NULLS LAST`,
    [tenantId, assetId],
  );
  return rows;
}

export async function getOverdueSchedules(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT ms.*, a.name AS asset_name, a.asset_type
     FROM maintenance_schedules ms
     JOIN assets a ON a.id = ms.asset_id AND a.tenant_id = ms.tenant_id
     WHERE ms.tenant_id = $1 AND ms.is_active = true AND ms.next_due_at <= now()
     ORDER BY ms.next_due_at ASC`,
    [tenantId],
  );
  return rows;
}

// ── Maintenance Logs ──

export async function startMaintenance(
  db: PoolClient,
  tenantId: string,
  assetId: string,
  input: { type: string; description?: string; scheduleId?: string; startTime?: string; performedBy?: string },
) {
  const { rows: logs } = await db.query(
    `INSERT INTO maintenance_logs (tenant_id, asset_id, schedule_id, performed_by, type, description, start_time)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [tenantId, assetId, input.scheduleId ?? null, input.performedBy ?? null, input.type, input.description ?? null, input.startTime ?? new Date().toISOString()],
  );

  await db.query(
    `UPDATE assets SET status = 'UNDER_MAINTENANCE' WHERE id = $1 AND tenant_id = $2`,
    [assetId, tenantId],
  );

  return logs[0];
}

export async function completeMaintenance(
  db: PoolClient,
  tenantId: string,
  logId: string,
  input: { findings?: string; actionsTaken?: string; partsUsed?: string[]; endTime?: string },
) {
  const { rows: logRows } = await db.query(
    `SELECT asset_id FROM maintenance_logs WHERE id = $1 AND tenant_id = $2 AND status = 'IN_PROGRESS'`,
    [logId, tenantId],
  );
  if (logRows.length === 0) {
    const err = new Error("Active maintenance log not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const assetId = logRows[0].asset_id;
  const endTime = input.endTime ?? new Date().toISOString();

  const { rows: updated } = await db.query(
    `UPDATE maintenance_logs
     SET status = 'COMPLETED', end_time = $1, findings = $2, actions_taken = $3, parts_used = $4
     WHERE id = $5 AND tenant_id = $6
     RETURNING *`,
    [endTime, input.findings ?? null, input.actionsTaken ?? null, input.partsUsed ?? null, logId, tenantId],
  );

  await db.query(
    `UPDATE assets SET status = 'ACTIVE' WHERE id = $1 AND tenant_id = $2`,
    [assetId, tenantId],
  );

  return updated[0];
}

export async function getMaintenanceHistory(
  db: PoolClient,
  tenantId: string,
  assetId?: string,
) {
  let query = `SELECT ml.*, u.full_name AS performed_by_name
               FROM maintenance_logs ml
               LEFT JOIN users u ON u.id = ml.performed_by AND u.tenant_id = ml.tenant_id
               WHERE ml.tenant_id = $1`;
  const params: unknown[] = [tenantId];
  if (assetId) {
    query += ` AND ml.asset_id = $2`;
    params.push(assetId);
  }
  query += ` ORDER BY ml.start_time DESC LIMIT 50`;
  const { rows } = await db.query(query, params);
  return rows;
}

export async function getActiveMaintenanceCount(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS count FROM maintenance_logs
     WHERE tenant_id = $1 AND status = 'IN_PROGRESS'`,
    [tenantId],
  );
  return rows[0].count;
}

// ── Tools ──

export async function createTool(
  db: PoolClient,
  tenantId: string,
  input: { name: string; toolType?: string; serialNumber?: string; location?: string; totalLifeExpected?: number; calibrationDueDate?: string },
) {
  const { rows } = await db.query(
    `INSERT INTO tools (tenant_id, name, tool_type, serial_number, location, total_life_expected, calibration_due_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [tenantId, input.name, input.toolType ?? null, input.serialNumber ?? null, input.location ?? null, input.totalLifeExpected ?? null, input.calibrationDueDate ?? null],
  );
  return rows[0];
}

export async function getTools(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT t.*, a.name AS asset_name
     FROM tools t
     LEFT JOIN assets a ON a.id = t.asset_id AND a.tenant_id = t.tenant_id
     WHERE t.tenant_id = $1
     ORDER BY t.name ASC`,
    [tenantId],
  );
  return rows;
}

export async function issueTool(db: PoolClient, tenantId: string, toolId: string, assetId: string) {
  const { rows } = await db.query(
    `UPDATE tools SET status = 'IN_USE', asset_id = $1
     WHERE id = $2 AND tenant_id = $3 AND status = 'AVAILABLE'
     RETURNING *`,
    [assetId, toolId, tenantId],
  );
  if (rows.length === 0) {
    const err = new Error("Tool not found or not available");
    (err as any).statusCode = 400;
    throw err;
  }
  return rows[0];
}

export async function returnTool(db: PoolClient, tenantId: string, toolId: string) {
  const { rows } = await db.query(
    `UPDATE tools SET status = 'AVAILABLE', asset_id = NULL
     WHERE id = $1 AND tenant_id = $2 AND status = 'IN_USE'
     RETURNING *`,
    [toolId, tenantId],
  );
  if (rows.length === 0) {
    const err = new Error("Tool not found or not currently issued");
    (err as any).statusCode = 400;
    throw err;
  }
  return rows[0];
}

export async function logCalibration(db: PoolClient, tenantId: string, toolId: string, dueDate: string) {
  const { rows } = await db.query(
    `UPDATE tools SET last_calibrated_at = now(), calibration_due_date = $1
     WHERE id = $2 AND tenant_id = $3
     RETURNING *`,
    [dueDate, toolId, tenantId],
  );
  if (rows.length === 0) {
    const err = new Error("Tool not found");
    (err as any).statusCode = 404;
    throw err;
  }
  return rows[0];
}
