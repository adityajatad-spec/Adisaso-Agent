import type { PoolClient } from "pg";

export interface StepInput {
  sequenceNumber: number;
  name: string;
  description?: string;
  isOptional?: boolean;
  configuration?: Record<string, unknown>;
}

export interface CreateProcessInput {
  name: string;
  description?: string;
  steps?: StepInput[];
}

export interface UpdateProcessInput {
  name?: string;
  description?: string;
  steps?: StepInput[];
}

export async function createProcess(
  db: PoolClient,
  tenantId: string,
  input: CreateProcessInput,
) {
  const { rows: procRows } = await db.query(
    `INSERT INTO process_definitions (tenant_id, name, description)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [tenantId, input.name, input.description ?? null],
  );

  const process = procRows[0];

  if (input.steps && input.steps.length > 0) {
    const steps: Record<string, unknown>[] = [];
    for (const step of input.steps) {
      const { rows: stepRows } = await db.query(
        `INSERT INTO process_steps
           (process_definition_id, tenant_id, sequence_number, name, description, is_optional, configuration)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          process.id,
          tenantId,
          step.sequenceNumber,
          step.name,
          step.description ?? null,
          step.isOptional ?? false,
          step.configuration ? JSON.stringify(step.configuration) : "{}",
        ],
      );
      steps.push(stepRows[0]);
    }
    process.steps = steps;
  } else {
    process.steps = [];
  }

  return process;
}

export async function getProcessById(
  db: PoolClient,
  tenantId: string,
  processId: string,
) {
  const { rows: procRows } = await db.query(
    `SELECT * FROM process_definitions WHERE id = $1 AND tenant_id = $2`,
    [processId, tenantId],
  );

  if (procRows.length === 0) return null;

  const process = procRows[0];

  const { rows: stepRows } = await db.query(
    `SELECT * FROM process_steps
     WHERE process_definition_id = $1 AND tenant_id = $2
     ORDER BY sequence_number`,
    [processId, tenantId],
  );

  process.steps = stepRows;
  return process;
}

export async function getAllProcesses(
  db: PoolClient,
  tenantId: string,
) {
  const { rows } = await db.query(
    `SELECT id, tenant_id, name, description, is_active, created_at, updated_at
     FROM process_definitions
     WHERE tenant_id = $1 AND is_active = true
     ORDER BY name`,
    [tenantId],
  );
  return rows;
}

export async function updateProcess(
  db: PoolClient,
  tenantId: string,
  processId: string,
  input: UpdateProcessInput,
) {
  const setClauses: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (input.name !== undefined) {
    setClauses.push(`name = $${idx++}`);
    params.push(input.name);
  }
  if (input.description !== undefined) {
    setClauses.push(`description = $${idx++}`);
    params.push(input.description);
  }

  if (setClauses.length > 0) {
    setClauses.push(`updated_at = now()`);
    params.push(processId, tenantId);

    await db.query(
      `UPDATE process_definitions
       SET ${setClauses.join(", ")}
       WHERE id = $${idx++} AND tenant_id = $${idx++}`,
      params,
    );
  }

  if (input.steps !== undefined) {
    await db.query(
      `DELETE FROM process_steps
       WHERE process_definition_id = $1 AND tenant_id = $2`,
      [processId, tenantId],
    );

    for (const step of input.steps) {
      await db.query(
        `INSERT INTO process_steps
           (process_definition_id, tenant_id, sequence_number, name, description, is_optional, configuration)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          processId,
          tenantId,
          step.sequenceNumber,
          step.name,
          step.description ?? null,
          step.isOptional ?? false,
          step.configuration ? JSON.stringify(step.configuration) : "{}",
        ],
      );
    }
  }

  return getProcessById(db, tenantId, processId);
}

export async function deleteProcess(
  db: PoolClient,
  tenantId: string,
  processId: string,
) {
  const { rowCount } = await db.query(
    `UPDATE process_definitions
     SET is_active = false, updated_at = now()
     WHERE id = $1 AND tenant_id = $2`,
    [processId, tenantId],
  );
  return (rowCount ?? 0) > 0;
}
