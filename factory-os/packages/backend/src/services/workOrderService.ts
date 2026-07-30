import type { PoolClient } from "pg";

export interface CreateWorkOrderInput {
  processDefinitionId: string;
  orderNumber: string;
  customerPo?: string;
  partNumber?: string;
  quantityOrdered: number;
  priority?: string;
}

export async function createWorkOrder(
  db: PoolClient,
  tenantId: string,
  userId: string,
  input: CreateWorkOrderInput,
) {
  const { rows: woRows } = await db.query(
    `INSERT INTO work_orders
       (tenant_id, process_definition_id, order_number, customer_po, part_number, quantity_ordered, priority, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      tenantId,
      input.processDefinitionId,
      input.orderNumber,
      input.customerPo ?? null,
      input.partNumber ?? null,
      input.quantityOrdered,
      input.priority ?? "NORMAL",
      userId,
    ],
  );

  const workOrder = woRows[0];

  const { rows: stepRows } = await db.query(
    `SELECT id, sequence_number FROM process_steps
     WHERE process_definition_id = $1 AND tenant_id = $2
     ORDER BY sequence_number`,
    [input.processDefinitionId, tenantId],
  );

  const routing: Record<string, unknown>[] = [];
  for (const step of stepRows) {
    const { rows: rRows } = await db.query(
      `INSERT INTO work_order_routing
         (work_order_id, tenant_id, step_id, sequence_number, status)
       VALUES ($1, $2, $3, $4, 'PENDING')
       RETURNING *`,
      [workOrder.id, tenantId, step.id, step.sequence_number],
    );
    routing.push(rRows[0]);
  }

  workOrder.routing = routing;
  return workOrder;
}

export async function getWorkOrderById(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
) {
  const { rows: woRows } = await db.query(
    `SELECT * FROM work_orders WHERE id = $1 AND tenant_id = $2`,
    [workOrderId, tenantId],
  );

  if (woRows.length === 0) return null;

  const workOrder = woRows[0];

  const { rows: routingRows } = await db.query(
    `SELECT r.*, s.name AS step_name
     FROM work_order_routing r
     JOIN process_steps s ON s.id = r.step_id AND s.tenant_id = r.tenant_id
     WHERE r.work_order_id = $1 AND r.tenant_id = $2
     ORDER BY r.sequence_number`,
    [workOrderId, tenantId],
  );

  workOrder.routing = routingRows;
  return workOrder;
}

export interface WorkOrderFilters {
  status?: string;
  processDefinitionId?: string;
}

export async function getAllWorkOrders(
  db: PoolClient,
  tenantId: string,
  filters?: WorkOrderFilters,
) {
  const conditions: string[] = ["tenant_id = $1"];
  const params: unknown[] = [tenantId];
  let idx = 2;

  if (filters?.status) {
    conditions.push(`status = $${idx++}`);
    params.push(filters.status);
  }
  if (filters?.processDefinitionId) {
    conditions.push(`process_definition_id = $${idx++}`);
    params.push(filters.processDefinitionId);
  }

  const { rows } = await db.query(
    `SELECT * FROM work_orders
     WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC`,
    params,
  );
  return rows;
}

const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ["RELEASED"],
  RELEASED: ["IN_PROGRESS", "ON_HOLD"],
  IN_PROGRESS: ["COMPLETED", "ON_HOLD"],
  ON_HOLD: ["IN_PROGRESS", "CANCELLED"],
};

export async function updateWorkOrderStatus(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
  status: string,
) {
  const { rows: woRows } = await db.query(
    `SELECT status FROM work_orders WHERE id = $1 AND tenant_id = $2`,
    [workOrderId, tenantId],
  );

  if (woRows.length === 0) return null;

  const current = woRows[0].status;
  const allowed = VALID_STATUS_TRANSITIONS[current];

  if (!allowed || !allowed.includes(status)) {
    const err = new Error(
      `Cannot transition from ${current} to ${status}`,
    );
    (err as any).statusCode = 400;
    throw err;
  }

  const { rows: updated } = await db.query(
    `UPDATE work_orders
     SET status = $1, updated_at = now()
     WHERE id = $2 AND tenant_id = $3
     RETURNING *`,
    [status, workOrderId, tenantId],
  );

  return updated[0];
}

export async function startStep(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
  stepRoutingId: string,
  operatorId: string,
) {
  const { rows: woRows } = await db.query(
    `SELECT status FROM work_orders WHERE id = $1 AND tenant_id = $2`,
    [workOrderId, tenantId],
  );

  if (woRows.length === 0) {
    const err = new Error("Work order not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const woStatus = woRows[0].status;
  if (woStatus !== "RELEASED" && woStatus !== "IN_PROGRESS") {
    const err = new Error(
      `Cannot start step when work order is ${woStatus}`,
    );
    (err as any).statusCode = 400;
    throw err;
  }

  const { rows: checkRows } = await db.query(
    `SELECT status FROM work_order_routing
     WHERE id = $1 AND work_order_id = $2 AND tenant_id = $3`,
    [stepRoutingId, workOrderId, tenantId],
  );

  if (checkRows.length === 0) {
    const err = new Error("Routing step not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const stepStatus = checkRows[0].status;
  if (stepStatus === "IN_PROGRESS") {
    const err = new Error("This step is already in progress");
    (err as any).statusCode = 400;
    throw err;
  }
  if (stepStatus === "COMPLETED") {
    const err = new Error("This step has already been completed");
    (err as any).statusCode = 400;
    throw err;
  }

  if (woStatus === "RELEASED") {
    await db.query(
      `UPDATE work_orders
       SET status = 'IN_PROGRESS', updated_at = now()
       WHERE id = $1 AND tenant_id = $2`,
      [workOrderId, tenantId],
    );
  }

  const { rows: rRows } = await db.query(
    `UPDATE work_order_routing
     SET status = 'IN_PROGRESS', started_at = now(), operator_id = $1
     WHERE id = $2 AND work_order_id = $3 AND tenant_id = $4
     RETURNING *`,
    [operatorId, stepRoutingId, workOrderId, tenantId],
  );

  return rRows[0];
}

export async function completeStep(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
  stepRoutingId: string,
  notes?: string,
) {
  const { rows: checkRows } = await db.query(
    `SELECT status FROM work_order_routing
     WHERE id = $1 AND work_order_id = $2 AND tenant_id = $3`,
    [stepRoutingId, workOrderId, tenantId],
  );

  if (checkRows.length === 0) {
    const err = new Error("Routing step not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const stepStatus = checkRows[0].status;
  if (stepStatus === "PENDING") {
    const err = new Error("Cannot complete a step that has not been started");
    (err as any).statusCode = 400;
    throw err;
  }
  if (stepStatus === "COMPLETED") {
    const err = new Error("This step has already been completed");
    (err as any).statusCode = 400;
    throw err;
  }
  if (stepStatus !== "IN_PROGRESS") {
    const err = new Error(
      `Cannot complete a step with status: ${stepStatus}`,
    );
    (err as any).statusCode = 400;
    throw err;
  }

  const { rows: rRows } = await db.query(
    `UPDATE work_order_routing
     SET status = 'COMPLETED', completed_at = now(), notes = COALESCE($1, notes)
     WHERE id = $2 AND work_order_id = $3 AND tenant_id = $4
     RETURNING *`,
    [notes ?? null, stepRoutingId, workOrderId, tenantId],
  );

  const { rows: remaining } = await db.query(
    `SELECT COUNT(*)::int AS count
     FROM work_order_routing
     WHERE work_order_id = $1 AND tenant_id = $2
       AND status NOT IN ('COMPLETED', 'SKIPPED')`,
    [workOrderId, tenantId],
  );

  if (remaining[0].count === 0) {
    await db.query(
      `UPDATE work_orders
       SET status = 'COMPLETED', updated_at = now()
       WHERE id = $1 AND tenant_id = $2`,
      [workOrderId, tenantId],
    );
  }

  return rRows[0];
}
