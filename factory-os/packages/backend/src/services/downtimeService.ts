import type { PoolClient } from "pg";

export async function getReasons(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT * FROM downtime_reasons
     WHERE tenant_id = $1 AND is_active = true
     ORDER BY category, reason`,
    [tenantId],
  );
  return rows;
}

export async function createReason(
  db: PoolClient,
  tenantId: string,
  reason: string,
  category?: string,
) {
  const { rows } = await db.query(
    `INSERT INTO downtime_reasons (tenant_id, reason, category)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [tenantId, reason, category ?? null],
  );
  return rows[0];
}

export async function deleteReason(
  db: PoolClient,
  tenantId: string,
  reasonId: string,
) {
  const { rowCount } = await db.query(
    `UPDATE downtime_reasons
     SET is_active = false
     WHERE id = $1 AND tenant_id = $2`,
    [reasonId, tenantId],
  );
  return (rowCount ?? 0) > 0;
}

export async function startDowntime(
  db: PoolClient,
  tenantId: string,
  machineName: string,
  reasonId?: string,
  notes?: string,
) {
  const { rows } = await db.query(
    `INSERT INTO downtime_events (tenant_id, machine_name, reason_id, operator_id, started_at, notes)
     VALUES ($1, $2, $3, $4, now(), $5)
     RETURNING *`,
    [tenantId, machineName, reasonId ?? null, null, notes ?? null],
  );
  return rows[0];
}

export async function endDowntime(
  db: PoolClient,
  tenantId: string,
  eventId: string,
) {
  const { rows } = await db.query(
    `UPDATE downtime_events
     SET ended_at = now(),
         duration_minutes = EXTRACT(EPOCH FROM (now() - started_at)) / 60
     WHERE id = $1 AND tenant_id = $2 AND ended_at IS NULL
     RETURNING *`,
    [eventId, tenantId],
  );

  if (rows.length === 0) {
    const err = new Error("Active downtime event not found");
    (err as any).statusCode = 404;
    throw err;
  }

  return rows[0];
}

export async function getActiveDowntimes(
  db: PoolClient,
  tenantId: string,
) {
  const { rows } = await db.query(
    `SELECT e.*, r.reason, r.category
     FROM downtime_events e
     LEFT JOIN downtime_reasons r ON r.id = e.reason_id AND r.tenant_id = e.tenant_id
     WHERE e.tenant_id = $1 AND e.ended_at IS NULL
     ORDER BY e.started_at DESC`,
    [tenantId],
  );
  return rows;
}

export interface DowntimeFilters {
  from?: string;
  to?: string;
}

export async function getDowntimeHistory(
  db: PoolClient,
  tenantId: string,
  filters?: DowntimeFilters,
) {
  const conditions: string[] = ["tenant_id = $1"];
  const params: unknown[] = [tenantId];
  let idx = 2;

  if (filters?.from) {
    conditions.push(`started_at >= $${idx++}`);
    params.push(filters.from);
  }
  if (filters?.to) {
    conditions.push(`started_at <= $${idx++}`);
    params.push(filters.to);
  }

  const { rows } = await db.query(
    `SELECT e.*, r.reason, r.category
     FROM downtime_events e
     LEFT JOIN downtime_reasons r ON r.id = e.reason_id AND r.tenant_id = e.tenant_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY e.started_at DESC`,
    params,
  );
  return rows;
}
