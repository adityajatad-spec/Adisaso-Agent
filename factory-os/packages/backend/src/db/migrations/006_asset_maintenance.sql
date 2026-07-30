-- 006_asset_maintenance: Asset management & preventive maintenance

CREATE TABLE IF NOT EXISTS assets (
  id            UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  name          TEXT NOT NULL,
  asset_type    TEXT,
  location      TEXT,
  serial_number TEXT,
  status        TEXT NOT NULL DEFAULT 'ACTIVE',
  metadata      JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON assets;
CREATE POLICY tenant_isolation ON assets
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS maintenance_schedules (
  id                UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL REFERENCES tenants(id),
  asset_id          UUID NOT NULL,
  title             TEXT NOT NULL,
  description       TEXT,
  frequency_type    TEXT NOT NULL,
  frequency_value   INTEGER NOT NULL,
  last_completed_at TIMESTAMPTZ,
  next_due_at       TIMESTAMPTZ,
  checklist         JSONB NOT NULL DEFAULT '[]',
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (asset_id, tenant_id) REFERENCES assets(id, tenant_id)
);

ALTER TABLE maintenance_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON maintenance_schedules;
CREATE POLICY tenant_isolation ON maintenance_schedules
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id            UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  asset_id      UUID NOT NULL,
  schedule_id   UUID,
  work_order_id UUID,
  performed_by  UUID,
  type          TEXT NOT NULL,
  description   TEXT,
  start_time    TIMESTAMPTZ NOT NULL,
  end_time      TIMESTAMPTZ,
  findings      TEXT,
  actions_taken TEXT,
  parts_used    TEXT[],
  status        TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (asset_id, tenant_id) REFERENCES assets(id, tenant_id)
);

ALTER TABLE maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON maintenance_logs;
CREATE POLICY tenant_isolation ON maintenance_logs
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_asset
  ON maintenance_logs (asset_id, tenant_id, start_time DESC);

CREATE TABLE IF NOT EXISTS tools (
  id                   UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(id),
  name                 TEXT NOT NULL,
  tool_type            TEXT,
  serial_number        TEXT,
  asset_id             UUID,
  location             TEXT,
  status               TEXT NOT NULL DEFAULT 'AVAILABLE',
  calibration_due_date DATE,
  total_life_expected  DECIMAL,
  total_life_used      DECIMAL NOT NULL DEFAULT 0,
  last_calibrated_at   TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE tools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON tools;
CREATE POLICY tenant_isolation ON tools
  FOR ALL
  USING (tenant_id = get_current_tenant_id());
