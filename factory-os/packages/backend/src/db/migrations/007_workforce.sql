-- 007_workforce: Workforce & shift management

CREATE TABLE IF NOT EXISTS shifts (
  id         UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL REFERENCES tenants(id),
  name       TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (id, tenant_id)
);

ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON shifts;
CREATE POLICY tenant_isolation ON shifts
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS employee_profiles (
  id            UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  user_id       UUID NOT NULL,
  employee_code TEXT,
  phone         TEXT,
  date_of_birth DATE,
  hire_date     DATE,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (user_id, tenant_id) REFERENCES users(id, tenant_id),
  UNIQUE (tenant_id, employee_code)
);

ALTER TABLE employee_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON employee_profiles;
CREATE POLICY tenant_isolation ON employee_profiles
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS skill_certifications (
  id                    UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL REFERENCES tenants(id),
  employee_id           UUID NOT NULL,
  skill_name            TEXT NOT NULL,
  certification_number  TEXT,
  issued_date           DATE,
  expiry_date           DATE,
  is_valid              BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (employee_id, tenant_id) REFERENCES employee_profiles(id, tenant_id)
);

ALTER TABLE skill_certifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON skill_certifications;
CREATE POLICY tenant_isolation ON skill_certifications
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS shift_assignments (
  id            UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  employee_id   UUID NOT NULL,
  shift_id      UUID NOT NULL,
  assigned_date DATE NOT NULL,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (employee_id, tenant_id) REFERENCES employee_profiles(id, tenant_id),
  FOREIGN KEY (shift_id, tenant_id) REFERENCES shifts(id, tenant_id),
  UNIQUE (tenant_id, employee_id, assigned_date)
);

ALTER TABLE shift_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON shift_assignments;
CREATE POLICY tenant_isolation ON shift_assignments
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE TABLE IF NOT EXISTS attendance_logs (
  id          UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id),
  employee_id UUID NOT NULL,
  shift_id    UUID,
  check_in    TIMESTAMPTZ,
  check_out   TIMESTAMPTZ,
  status      TEXT NOT NULL DEFAULT 'PRESENT',
  notes       TEXT,
  PRIMARY KEY (id, tenant_id),
  FOREIGN KEY (employee_id, tenant_id) REFERENCES employee_profiles(id, tenant_id)
);

ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON attendance_logs;
CREATE POLICY tenant_isolation ON attendance_logs
  FOR ALL
  USING (tenant_id = get_current_tenant_id());

CREATE INDEX IF NOT EXISTS idx_attendance_logs_employee_date
  ON attendance_logs (employee_id, tenant_id, check_in DESC);

CREATE INDEX IF NOT EXISTS idx_shift_assignments_date
  ON shift_assignments (assigned_date, tenant_id);
