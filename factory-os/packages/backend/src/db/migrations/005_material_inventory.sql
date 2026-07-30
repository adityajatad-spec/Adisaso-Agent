-- 005_material_inventory: Material traceability and inventory management

CREATE TABLE IF NOT EXISTS materials (
  id               UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id),
  name             TEXT NOT NULL,
  code             TEXT,
  unit             TEXT,
  attributes       JSONB NOT NULL DEFAULT '{}',
  min_stock_level  DECIMAL,
  current_stock    DECIMAL NOT NULL DEFAULT 0,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON materials;
CREATE POLICY tenant_isolation ON materials
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS material_lots (
  id                     UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id              UUID NOT NULL REFERENCES tenants(id),
  material_id            UUID NOT NULL,
  lot_number             TEXT NOT NULL,
  supplier_name          TEXT,
  received_date          DATE,
  quantity_received      DECIMAL,
  quantity_remaining     DECIMAL,
  test_certificate_number TEXT,
  test_certificate_url   TEXT,
  status                 TEXT NOT NULL DEFAULT 'RECEIVED',
  notes                  TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (material_id, tenant_id) REFERENCES materials(id, tenant_id),
  UNIQUE (tenant_id, lot_number)
);

ALTER TABLE material_lots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON material_lots;
CREATE POLICY tenant_isolation ON material_lots
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_material_lots_material
  ON material_lots (material_id, tenant_id);

CREATE TABLE IF NOT EXISTS material_issues (
  id             UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES tenants(id),
  lot_id         UUID NOT NULL,
  work_order_id  UUID,
  issued_by      UUID NOT NULL,
  quantity       DECIMAL NOT NULL,
  issued_date    TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes          TEXT,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (lot_id, tenant_id) REFERENCES material_lots(id, tenant_id),
  FOREIGN KEY (work_order_id, tenant_id) REFERENCES work_orders(id, tenant_id),
  FOREIGN KEY (issued_by, tenant_id) REFERENCES users(id, tenant_id)
);

ALTER TABLE material_issues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON material_issues;
CREATE POLICY tenant_isolation ON material_issues
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_material_issues_wo
  ON material_issues (work_order_id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_material_issues_lot
  ON material_issues (lot_id, tenant_id);
