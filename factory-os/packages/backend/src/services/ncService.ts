import type { PoolClient } from "pg";

export interface CreateNCInput {
  workOrderId: string;
  stepRoutingId?: string;
  reportedBy: string;
  ncType: string;
  severity: string;
  description: string;
  imageUrls?: string[];
}

export interface AddActionInput {
  assignedTo?: string;
  action: string;
  dueDate?: string;
}

export async function createNC(
  db: PoolClient,
  tenantId: string,
  input: CreateNCInput,
) {
  const { rows } = await db.query(
    `INSERT INTO non_conformances
       (tenant_id, work_order_id, step_routing_id, reported_by, nc_type, severity, description, image_urls)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      tenantId,
      input.workOrderId,
      input.stepRoutingId ?? null,
      input.reportedBy,
      input.ncType,
      input.severity,
      input.description,
      input.imageUrls && input.imageUrls.length > 0
        ? `{${input.imageUrls.map((u) => `"${u.replace(/"/g, '\\"')}"`).join(",")}}`
        : null,
    ],
  );
  return rows[0];
}

export async function getNCById(
  db: PoolClient,
  tenantId: string,
  ncId: string,
) {
  const { rows: ncRows } = await db.query(
    `SELECT * FROM non_conformances WHERE id = $1 AND tenant_id = $2`,
    [ncId, tenantId],
  );
  if (ncRows.length === 0) return null;

  const nc = ncRows[0];

  const { rows: actions } = await db.query(
    `SELECT id, tenant_id, non_conformance_id, assigned_to, action, due_date, status, completed_at, notes
     FROM corrective_actions
     WHERE non_conformance_id = $1 AND tenant_id = $2`,
    [ncId, tenantId],
  );
  nc.corrective_actions = actions;
  return nc;
}

export async function getNCsForWorkOrder(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
) {
  const { rows } = await db.query(
    `SELECT nc.*, u.full_name AS reported_by_name
     FROM non_conformances nc
     LEFT JOIN users u ON u.id = nc.reported_by AND u.tenant_id = nc.tenant_id
     WHERE nc.work_order_id = $1 AND nc.tenant_id = $2
     ORDER BY nc.created_at DESC`,
    [workOrderId, tenantId],
  );
  return rows;
}

export async function updateNCStatus(
  db: PoolClient,
  tenantId: string,
  ncId: string,
  status: string,
) {
  const { rows } = await db.query(
    `UPDATE non_conformances
     SET status = $1, updated_at = now()
     WHERE id = $2 AND tenant_id = $3
     RETURNING *`,
    [status, ncId, tenantId],
  );
  return rows[0] ?? null;
}

export async function addCorrectiveAction(
  db: PoolClient,
  tenantId: string,
  ncId: string,
  input: AddActionInput,
) {
  const { rows } = await db.query(
    `INSERT INTO corrective_actions
       (tenant_id, non_conformance_id, assigned_to, action, due_date)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      tenantId,
      ncId,
      input.assignedTo ?? null,
      input.action,
      input.dueDate ?? null,
    ],
  );
  return rows[0];
}

export async function updateCorrectiveActionStatus(
  db: PoolClient,
  tenantId: string,
  actionId: string,
  status: string,
  notes?: string,
) {
  const setClauses: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  setClauses.push(`status = $${idx++}`);
  params.push(status);

  if (status === "COMPLETED") {
    setClauses.push("completed_at = now()");
  }
  if (notes !== undefined) {
    setClauses.push(`notes = $${idx++}`);
    params.push(notes);
  }

  params.push(actionId, tenantId);

  const { rows } = await db.query(
    `UPDATE corrective_actions
     SET ${setClauses.join(", ")}
     WHERE id = $${idx} AND tenant_id = $${idx + 1}
     RETURNING *`,
    params,
  );
  return rows[0] ?? null;
}
