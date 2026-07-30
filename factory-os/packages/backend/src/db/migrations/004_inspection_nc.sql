-- 004_inspection_nc: Quality inspection and non-conformance management

CREATE TABLE IF NOT EXISTS inspection_templates (
  id               UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id),
  process_step_id  UUID NOT NULL,
  name             TEXT NOT NULL,
  checks           JSONB NOT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (process_step_id, tenant_id)
    REFERENCES process_steps(id, tenant_id)
);

ALTER TABLE inspection_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON inspection_templates;
CREATE POLICY tenant_isolation ON inspection_templates
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS inspection_results (
  id              UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  work_order_id   UUID NOT NULL,
  step_routing_id UUID NOT NULL,
  template_id     UUID,
  inspector_id    UUID NOT NULL,
  result          JSONB NOT NULL,
  overall_result  TEXT NOT NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (work_order_id, tenant_id)
    REFERENCES work_orders(id, tenant_id),
  FOREIGN KEY (step_routing_id, tenant_id)
    REFERENCES work_order_routing(id, tenant_id),
  FOREIGN KEY (inspector_id, tenant_id)
    REFERENCES users(id, tenant_id)
);

ALTER TABLE inspection_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON inspection_results;
CREATE POLICY tenant_isolation ON inspection_results
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_inspection_results_wo
  ON inspection_results (work_order_id, tenant_id);

CREATE TABLE IF NOT EXISTS non_conformances (
  id              UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  work_order_id   UUID NOT NULL,
  step_routing_id UUID,
  reported_by     UUID NOT NULL,
  nc_type         TEXT NOT NULL,
  severity        TEXT NOT NULL,
  description     TEXT NOT NULL,
  image_urls      TEXT[],
  status          TEXT NOT NULL DEFAULT 'OPEN',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (work_order_id, tenant_id)
    REFERENCES work_orders(id, tenant_id),
  FOREIGN KEY (step_routing_id, tenant_id)
    REFERENCES work_order_routing(id, tenant_id),
  FOREIGN KEY (reported_by, tenant_id)
    REFERENCES users(id, tenant_id)
);

ALTER TABLE non_conformances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON non_conformances;
CREATE POLICY tenant_isolation ON non_conformances
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_non_conformances_wo
  ON non_conformances (work_order_id, tenant_id);

CREATE TABLE IF NOT EXISTS corrective_actions (
  id                 UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES tenants(id),
  non_conformance_id UUID NOT NULL,
  assigned_to        UUID,
  action             TEXT NOT NULL,
  due_date           DATE,
  status             TEXT NOT NULL DEFAULT 'PENDING',
  completed_at       TIMESTAMPTZ,
  notes              TEXT,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (non_conformance_id, tenant_id)
    REFERENCES non_conformances(id, tenant_id)
);

ALTER TABLE corrective_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON corrective_actions;
CREATE POLICY tenant_isolation ON corrective_actions
  FOR ALL
  USING (tenant_id = get_current_tenant_id());
