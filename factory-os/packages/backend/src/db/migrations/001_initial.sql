-- 001_initial: Multi-tenant schema with Row-Level Security

-- ============================================================
-- Tenants table (global — no RLS)
-- ============================================================
CREATE TABLE IF NOT EXISTS tenants (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  subdomain   TEXT UNIQUE NOT NULL,
  industry_type TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  configuration JSONB NOT NULL DEFAULT '{}'
);

-- ============================================================
-- Users table (tenant-scoped — RLS enabled)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT,
  role          TEXT NOT NULL DEFAULT 'operator',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  UNIQUE (tenant_id, email)
);

-- ============================================================
-- RLS helper: returns the tenant_id set in the session
-- ============================================================
CREATE OR REPLACE FUNCTION get_current_tenant_id()
RETURNS UUID
STABLE
LANGUAGE plpgsql AS $$
BEGIN
  RETURN current_setting('app.current_tenant_id', true)::UUID;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

-- ============================================================
-- Enable RLS on tenant-scoped tables
-- ============================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Drop existing policy first so the migration is idempotent
DROP POLICY IF EXISTS tenant_isolation ON users;

CREATE POLICY tenant_isolation ON users
  FOR ALL
  USING (tenant_id = get_current_tenant_id())
  WITH CHECK (tenant_id = get_current_tenant_id());
