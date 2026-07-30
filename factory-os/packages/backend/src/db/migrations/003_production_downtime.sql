-- 003_production_downtime: Production logging and downtime tracking

-- ============================================================
-- Production logs (per-step quantity recording)
-- ============================================================
CREATE TABLE IF NOT EXISTS production_logs (
  id               UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id),
  work_order_id    UUID NOT NULL,
  step_routing_id  UUID NOT NULL,
  operator_id      UUID NOT NULL,
  good_quantity    INTEGER NOT NULL DEFAULT 0,
  reject_quantity  INTEGER NOT NULL DEFAULT 0,
  notes            TEXT,
  logged_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (work_order_id, tenant_id)
    REFERENCES work_orders(id, tenant_id),
  FOREIGN KEY (step_routing_id, tenant_id)
    REFERENCES work_order_routing(id, tenant_id)
);

ALTER TABLE production_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON production_logs;
CREATE POLICY tenant_isolation ON production_logs
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

-- ============================================================
-- Downtime reasons (catalog)
-- ============================================================
CREATE TABLE IF NOT EXISTS downtime_reasons (
  id         UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL REFERENCES tenants(id),
  reason     TEXT NOT NULL,
  category   TEXT,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE downtime_reasons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON downtime_reasons;
CREATE POLICY tenant_isolation ON downtime_reasons
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

-- ============================================================
-- Downtime events
-- ============================================================
CREATE TABLE IF NOT EXISTS downtime_events (
  id             UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES tenants(id),
  machine_name   TEXT NOT NULL,
  reason_id      UUID,
  operator_id    UUID,
  started_at     TIMESTAMPTZ NOT NULL,
  ended_at       TIMESTAMPTZ,
  duration_minutes INTEGER,
  notes          TEXT,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (reason_id, tenant_id)
    REFERENCES downtime_reasons(id, tenant_id)
);

ALTER TABLE downtime_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON downtime_events;
CREATE POLICY tenant_isolation ON downtime_events
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_downtime_events_active
  ON downtime_events (tenant_id, ended_at)
  WHERE ended_at IS NULL;
