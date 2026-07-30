import type { PoolClient } from "pg";

export interface TemplateCheck {
  checkName: string;
  type: "numeric" | "boolean" | "pass_fail" | "visual";
  specMin: number | null;
  specMax: number | null;
  unit: string | null;
  required: boolean;
}

export interface CreateTemplateInput {
  processStepId: string;
  name: string;
  checks: TemplateCheck[];
}

export interface LogResultInput {
  workOrderId: string;
  stepRoutingId: string;
  templateId?: string;
  inspectorId: string;
  result: { checkName: string; value: unknown; passed: boolean; notes?: string }[];
  overallResult: "PASS" | "FAIL";
  notes?: string;
}

export async function createTemplate(
  db: PoolClient,
  tenantId: string,
  input: CreateTemplateInput,
) {
  const { rows } = await db.query(
    `INSERT INTO inspection_templates
       (tenant_id, process_step_id, name, checks)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [tenantId, input.processStepId, input.name, JSON.stringify(input.checks)],
  );
  return rows[0];
}

export async function getTemplatesByStep(
  db: PoolClient,
  tenantId: string,
  processStepId: string,
) {
  const { rows } = await db.query(
    `SELECT * FROM inspection_templates
     WHERE tenant_id = $1 AND process_step_id = $2 AND is_active = true
     ORDER BY created_at DESC`,
    [tenantId, processStepId],
  );
  return rows;
}

export async function getTemplateById(
  db: PoolClient,
  tenantId: string,
  templateId: string,
) {
  const { rows } = await db.query(
    `SELECT * FROM inspection_templates
     WHERE id = $1 AND tenant_id = $2`,
    [templateId, tenantId],
  );
  return rows[0] ?? null;
}

export async function logResult(
  db: PoolClient,
  tenantId: string,
  input: LogResultInput,
) {
  const { rows: routingRows } = await db.query(
    `SELECT r.status FROM work_order_routing r
     JOIN work_orders w ON w.id = r.work_order_id AND w.tenant_id = r.tenant_id
     WHERE r.id = $1 AND r.work_order_id = $2 AND r.tenant_id = $3
       AND w.status IN ('IN_PROGRESS', 'COMPLETED')`,
    [input.stepRoutingId, input.workOrderId, tenantId],
  );

  if (routingRows.length === 0) {
    const err = new Error(
      "Routing step not found or work order is not in progress/completed",
    ) as any;
    err.statusCode = 400;
    throw err;
  }

  const { rows } = await db.query(
    `INSERT INTO inspection_results
       (tenant_id, work_order_id, step_routing_id, template_id, inspector_id, result, overall_result, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      tenantId,
      input.workOrderId,
      input.stepRoutingId,
      input.templateId ?? null,
      input.inspectorId,
      JSON.stringify(input.result),
      input.overallResult,
      input.notes ?? null,
    ],
  );
  return rows[0];
}

export async function getResultsForWorkOrder(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
) {
  const { rows } = await db.query(
    `SELECT ir.*, it.name AS template_name
     FROM inspection_results ir
     LEFT JOIN inspection_templates it ON it.id = ir.template_id AND it.tenant_id = ir.tenant_id
     WHERE ir.work_order_id = $1 AND ir.tenant_id = $2
     ORDER BY ir.created_at DESC`,
    [workOrderId, tenantId],
  );
  return rows;
}
