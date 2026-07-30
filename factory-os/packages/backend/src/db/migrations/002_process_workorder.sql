-- 002_process_workorder: Process definitions and work orders

-- ============================================================
-- Process definitions
-- ============================================================
CREATE TABLE IF NOT EXISTS process_definitions (
  id          UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id),
  name        TEXT NOT NULL,
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE process_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON process_definitions;
CREATE POLICY tenant_isolation ON process_definitions
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

-- ============================================================
-- Process steps
-- ============================================================
CREATE TABLE IF NOT EXISTS process_steps (
  id                     UUID NOT NULL DEFAULT gen_random_uuid(),
  process_definition_id  UUID NOT NULL,
  tenant_id              UUID NOT NULL,
  sequence_number        INTEGER NOT NULL,
  name                   TEXT NOT NULL,
  description            TEXT,
  is_optional            BOOLEAN NOT NULL DEFAULT false,
  configuration          JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (process_definition_id, tenant_id)
    REFERENCES process_definitions(id, tenant_id)
);

ALTER TABLE process_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON process_steps;
CREATE POLICY tenant_isolation ON process_steps
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_process_steps_definition
  ON process_steps (process_definition_id, tenant_id, sequence_number);

-- ============================================================
-- Work orders
-- ============================================================
CREATE TABLE IF NOT EXISTS work_orders (
  id                     UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id              UUID NOT NULL REFERENCES tenants(id),
  process_definition_id  UUID NOT NULL,
  order_number           TEXT NOT NULL,
  customer_po            TEXT,
  part_number            TEXT,
  quantity_ordered       INTEGER,
  quantity_produced      INTEGER NOT NULL DEFAULT 0,
  status                 TEXT NOT NULL DEFAULT 'DRAFT',
  priority               TEXT NOT NULL DEFAULT 'NORMAL',
  created_by             UUID,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (process_definition_id, tenant_id)
    REFERENCES process_definitions(id, tenant_id),
  UNIQUE (tenant_id, order_number)
);

ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON work_orders;
CREATE POLICY tenant_isolation ON work_orders
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_work_orders_status
  ON work_orders (tenant_id, status, created_at DESC);

-- ============================================================
-- Work order routing (tracking each step's progress)
-- ============================================================
CREATE TABLE IF NOT EXISTS work_order_routing (
  id              UUID NOT NULL DEFAULT gen_random_uuid(),
  work_order_id   UUID NOT NULL,
  tenant_id       UUID NOT NULL,
  step_id         UUID NOT NULL,
  sequence_number INTEGER NOT NULL,
  status          TEXT NOT NULL DEFAULT 'PENDING',
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  operator_id     UUID,
  notes           TEXT,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (work_order_id, tenant_id)
    REFERENCES work_orders(id, tenant_id),
  FOREIGN KEY (step_id, tenant_id)
    REFERENCES process_steps(id, tenant_id)
);

ALTER TABLE work_order_routing ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON work_order_routing;
CREATE POLICY tenant_isolation ON work_order_routing
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_work_order_routing_order
  ON work_order_routing (work_order_id, tenant_id, sequence_number);

CREATE INDEX IF NOT EXISTS idx_work_order_routing_status
  ON work_order_routing (tenant_id, status);
