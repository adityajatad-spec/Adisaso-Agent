import type { PoolClient } from "pg";

export interface LogProductionInput {
  workOrderId: string;
  stepRoutingId: string;
  goodQuantity: number;
  rejectQuantity: number;
  notes?: string;
}

export async function logProduction(
  db: PoolClient,
  tenantId: string,
  operatorId: string,
  input: LogProductionInput,
) {
  const { rows: checkRows } = await db.query(
    `SELECT status FROM work_orders
     WHERE id = $1 AND tenant_id = $2`,
    [input.workOrderId, tenantId],
  );

  if (checkRows.length === 0) {
    const err = new Error("Work order not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const woStatus = checkRows[0].status;
  if (woStatus === "COMPLETED" || woStatus === "CANCELLED") {
    const err = new Error(
      `Cannot log production against a ${woStatus} work order`,
    );
    (err as any).statusCode = 400;
    throw err;
  }

  const { rows: stepCheck } = await db.query(
    `SELECT status FROM work_order_routing
     WHERE id = $1 AND work_order_id = $2 AND tenant_id = $3`,
    [input.stepRoutingId, input.workOrderId, tenantId],
  );

  if (stepCheck.length === 0) {
    const err = new Error("Routing step not found");
    (err as any).statusCode = 404;
    throw err;
  }

  const { rows: logRows } = await db.query(
    `INSERT INTO production_logs
       (tenant_id, work_order_id, step_routing_id, operator_id, good_quantity, reject_quantity, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      tenantId,
      input.workOrderId,
      input.stepRoutingId,
      operatorId,
      input.goodQuantity,
      input.rejectQuantity,
      input.notes ?? null,
    ],
  );

  await db.query(
    `UPDATE work_orders
     SET quantity_produced = quantity_produced + $1, updated_at = now()
     WHERE id = $2 AND tenant_id = $3`,
    [input.goodQuantity, input.workOrderId, tenantId],
  );

  return logRows[0];
}

export async function getProductionLogs(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
  stepRoutingId?: string,
) {
  const conditions: string[] = [
    "tenant_id = $1",
    "work_order_id = $2",
  ];
  const params: unknown[] = [tenantId, workOrderId];
  let idx = 3;

  if (stepRoutingId) {
    conditions.push(`step_routing_id = $${idx++}`);
    params.push(stepRoutingId);
  }

  const { rows } = await db.query(
    `SELECT * FROM production_logs
     WHERE ${conditions.join(" AND ")}
     ORDER BY logged_at DESC`,
    params,
  );
  return rows;
}
