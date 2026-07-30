import type { PoolClient } from "pg";

export interface CreateMaterialInput {
  name: string;
  code?: string;
  unit?: string;
  attributes?: Record<string, unknown>;
  minStockLevel?: number;
}

export interface ReceiveLotInput {
  materialId: string;
  lotNumber: string;
  supplierName?: string;
  quantityReceived: number;
  testCertificateNumber?: string;
  testCertificateUrl?: string;
  notes?: string;
}

export interface IssueMaterialInput {
  lotId: string;
  workOrderId?: string;
  issuedBy: string;
  quantity: number;
  notes?: string;
}

export async function createMaterial(
  db: PoolClient,
  tenantId: string,
  input: CreateMaterialInput,
) {
  const { rows } = await db.query(
    `INSERT INTO materials
       (tenant_id, name, code, unit, attributes, min_stock_level)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      tenantId,
      input.name,
      input.code ?? null,
      input.unit ?? null,
      input.attributes ? JSON.stringify(input.attributes) : "{}",
      input.minStockLevel ?? null,
    ],
  );
  return rows[0];
}

export async function getMaterials(
  db: PoolClient,
  tenantId: string,
) {
  const { rows } = await db.query(
    `SELECT * FROM materials
     WHERE tenant_id = $1 AND is_active = true
     ORDER BY name ASC`,
    [tenantId],
  );
  return rows;
}

export async function getMaterialById(
  db: PoolClient,
  tenantId: string,
  id: string,
) {
  const { rows } = await db.query(
    `SELECT * FROM materials WHERE id = $1 AND tenant_id = $2`,
    [id, tenantId],
  );
  return rows[0] ?? null;
}

export async function receiveLot(
  db: PoolClient,
  tenantId: string,
  input: ReceiveLotInput,
) {
  const { rows: lotRows } = await db.query(
    `INSERT INTO material_lots
       (tenant_id, material_id, lot_number, supplier_name, quantity_received, quantity_remaining, test_certificate_number, test_certificate_url, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      tenantId,
      input.materialId,
      input.lotNumber,
      input.supplierName ?? null,
      input.quantityReceived,
      input.quantityReceived,
      input.testCertificateNumber ?? null,
      input.testCertificateUrl ?? null,
      input.notes ?? null,
    ],
  );

  await db.query(
    `UPDATE materials
     SET current_stock = current_stock + $1
     WHERE id = $2 AND tenant_id = $3`,
    [input.quantityReceived, input.materialId, tenantId],
  );

  return lotRows[0];
}

export async function getLots(
  db: PoolClient,
  tenantId: string,
  materialId?: string,
) {
  let query = `SELECT * FROM material_lots WHERE tenant_id = $1`;
  const params: unknown[] = [tenantId];
  if (materialId) {
    query += ` AND material_id = $2`;
    params.push(materialId);
  }
  query += ` ORDER BY created_at DESC`;
  const { rows } = await db.query(query, params);
  return rows;
}

export async function issueMaterial(
  db: PoolClient,
  tenantId: string,
  input: IssueMaterialInput,
) {
  const { rows: lotRows } = await db.query(
    `SELECT quantity_remaining, material_id FROM material_lots
     WHERE id = $1 AND tenant_id = $2
     FOR UPDATE`,
    [input.lotId, tenantId],
  );

  if (lotRows.length === 0) {
    throw new Error("Lot not found");
  }

  const lot = lotRows[0];
  if (Number(lot.quantity_remaining) < input.quantity) {
    throw new Error(
      `Insufficient quantity in lot. Available: ${lot.quantity_remaining}, requested: ${input.quantity}`,
    );
  }

  const { rows: issueRows } = await db.query(
    `INSERT INTO material_issues
       (tenant_id, lot_id, work_order_id, issued_by, quantity, notes)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      tenantId,
      input.lotId,
      input.workOrderId ?? null,
      input.issuedBy,
      input.quantity,
      input.notes ?? null,
    ],
  );

  await db.query(
    `UPDATE material_lots
     SET quantity_remaining = quantity_remaining - $1
     WHERE id = $2 AND tenant_id = $3`,
    [input.quantity, input.lotId, tenantId],
  );

  await db.query(
    `UPDATE materials
     SET current_stock = current_stock - $1
     WHERE id = $2 AND tenant_id = $3`,
    [input.quantity, lot.material_id, tenantId],
  );

  return issueRows[0];
}

export async function getIssueHistory(
  db: PoolClient,
  tenantId: string,
  workOrderId?: string,
) {
  let query = `
    SELECT mi.*, ml.lot_number, m.name AS material_name, u.full_name AS issued_by_name
    FROM material_issues mi
    JOIN material_lots ml ON ml.id = mi.lot_id AND ml.tenant_id = mi.tenant_id
    JOIN materials m ON m.id = ml.material_id AND m.tenant_id = ml.tenant_id
    JOIN users u ON u.id = mi.issued_by AND u.tenant_id = mi.tenant_id
    WHERE mi.tenant_id = $1`;
  const params: unknown[] = [tenantId];

  if (workOrderId) {
    query += ` AND mi.work_order_id = $2`;
    params.push(workOrderId);
  }

  query += ` ORDER BY mi.issued_date DESC`;
  const { rows } = await db.query(query, params);
  return rows;
}

export async function getTraceability(
  db: PoolClient,
  tenantId: string,
  workOrderId: string,
) {
  const { rows } = await db.query(
    `SELECT mi.id, mi.quantity, mi.issued_date, mi.notes,
            ml.id AS lot_id, ml.lot_number, ml.supplier_name, ml.quantity_received, ml.quantity_remaining,
            ml.test_certificate_number, ml.test_certificate_url, ml.status AS lot_status,
            m.id AS material_id, m.name AS material_name, m.code AS material_code, m.unit,
            u.full_name AS issued_by_name
     FROM material_issues mi
     JOIN material_lots ml ON ml.id = mi.lot_id AND ml.tenant_id = mi.tenant_id
     JOIN materials m ON m.id = ml.material_id AND m.tenant_id = ml.tenant_id
     JOIN users u ON u.id = mi.issued_by AND u.tenant_id = mi.tenant_id
     WHERE mi.work_order_id = $1 AND mi.tenant_id = $2
     ORDER BY mi.issued_date DESC`,
    [workOrderId, tenantId],
  );
  return rows;
}
