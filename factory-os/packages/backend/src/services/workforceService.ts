import type { PoolClient } from "pg";
import bcrypt from "bcryptjs";

// ── Employees ──

export async function createEmployee(
  db: PoolClient,
  tenantId: string,
  input: {
    email?: string;
    fullName?: string;
    password?: string;
    userId?: string;
    employeeCode: string;
    phone?: string;
    dateOfBirth?: string;
    hireDate?: string;
  },
) {
  let userId = input.userId;

  if (!userId) {
    if (!input.email || !input.fullName) {
      const err = new Error("userId or (email and fullName) is required");
      (err as any).statusCode = 400;
      throw err;
    }

    const { rows: existing } = await db.query(
      `SELECT id, email FROM users WHERE tenant_id = $1 AND email = $2`,
      [tenantId, input.email],
    );
    if (existing.length > 0) {
      userId = existing[0].id;
    } else {
      const passwordHash = await bcrypt.hash(input.password ?? "employee123", 10);
      const { rows: userRows } = await db.query(
        `INSERT INTO users (tenant_id, email, password_hash, full_name, role)
         VALUES ($1, $2, $3, $4, 'operator')
         RETURNING id`,
        [tenantId, input.email, passwordHash, input.fullName],
      );
      userId = userRows[0].id;
    }
  }

  const { rows } = await db.query(
    `INSERT INTO employee_profiles (tenant_id, user_id, employee_code, phone, date_of_birth, hire_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [tenantId, userId, input.employeeCode, input.phone ?? null, input.dateOfBirth ?? null, input.hireDate ?? null],
  );
  return rows[0];
}

export async function getEmployees(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT ep.*, u.email, u.full_name, u.role,
            (SELECT COUNT(*)::int FROM skill_certifications sc
             WHERE sc.employee_id = ep.id AND sc.tenant_id = ep.tenant_id AND sc.is_valid = true) AS skills_count
     FROM employee_profiles ep
     JOIN users u ON u.id = ep.user_id AND u.tenant_id = ep.tenant_id
     WHERE ep.tenant_id = $1
     ORDER BY u.full_name ASC`,
    [tenantId],
  );
  return rows;
}

export async function getEmployeeById(db: PoolClient, tenantId: string, id: string) {
  const { rows } = await db.query(
    `SELECT ep.*, u.email, u.full_name, u.role
     FROM employee_profiles ep
     JOIN users u ON u.id = ep.user_id AND u.tenant_id = ep.tenant_id
     WHERE ep.id = $1 AND ep.tenant_id = $2`,
    [id, tenantId],
  );
  if (rows.length === 0) return null;
  return rows[0];
}

export async function getEmployeeByUserId(db: PoolClient, tenantId: string, userId: string) {
  const { rows } = await db.query(
    `SELECT * FROM employee_profiles WHERE tenant_id = $1 AND user_id = $2`,
    [tenantId, userId],
  );
  return rows[0] ?? null;
}

// ── Skills & Certifications ──

export async function addSkill(
  db: PoolClient,
  tenantId: string,
  employeeId: string,
  input: { skillName: string; certificationNumber?: string; issuedDate?: string; expiryDate?: string },
) {
  const { rows } = await db.query(
    `INSERT INTO skill_certifications (tenant_id, employee_id, skill_name, certification_number, issued_date, expiry_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [tenantId, employeeId, input.skillName, input.certificationNumber ?? null, input.issuedDate ?? null, input.expiryDate ?? null],
  );
  return rows[0];
}

export async function getSkills(db: PoolClient, tenantId: string, employeeId: string) {
  const { rows } = await db.query(
    `SELECT * FROM skill_certifications
     WHERE tenant_id = $1 AND employee_id = $2
     ORDER BY created_at DESC`,
    [tenantId, employeeId],
  );
  return rows;
}

export async function revokeSkill(db: PoolClient, tenantId: string, skillId: string) {
  const { rows } = await db.query(
    `UPDATE skill_certifications SET is_valid = false
     WHERE id = $1 AND tenant_id = $2
     RETURNING *`,
    [skillId, tenantId],
  );
  return rows[0] ?? null;
}

// ── Shifts ──

export async function createShift(
  db: PoolClient,
  tenantId: string,
  input: { name: string; startTime: string; endTime: string; isActive?: boolean },
) {
  const { rows } = await db.query(
    `INSERT INTO shifts (tenant_id, name, start_time, end_time, is_active)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [tenantId, input.name, input.startTime, input.endTime, input.isActive ?? true],
  );
  return rows[0];
}

export async function getShifts(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT s.*,
            (SELECT COUNT(*)::int FROM shift_assignments sa
             WHERE sa.shift_id = s.id AND sa.tenant_id = s.tenant_id AND sa.assigned_date = CURRENT_DATE) AS assigned_today
     FROM shifts s
     WHERE s.tenant_id = $1
     ORDER BY s.start_time ASC`,
    [tenantId],
  );
  return rows;
}

// ── Shift Assignments ──

export async function assignShift(
  db: PoolClient,
  tenantId: string,
  input: { employeeId: string; shiftId: string; assignedDate: string },
) {
  const { rows } = await db.query(
    `INSERT INTO shift_assignments (tenant_id, employee_id, shift_id, assigned_date)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (tenant_id, employee_id, assigned_date)
     DO UPDATE SET shift_id = EXCLUDED.shift_id
     RETURNING *`,
    [tenantId, input.employeeId, input.shiftId, input.assignedDate],
  );
  return rows[0];
}

export async function getShiftAssignments(
  db: PoolClient,
  tenantId: string,
  fromDate: string,
  toDate: string,
) {
  const { rows } = await db.query(
    `SELECT sa.*, s.name AS shift_name, s.start_time, s.end_time,
            u.full_name AS employee_name, ep.employee_code
     FROM shift_assignments sa
     JOIN shifts s ON s.id = sa.shift_id AND s.tenant_id = sa.tenant_id
     JOIN employee_profiles ep ON ep.id = sa.employee_id AND ep.tenant_id = sa.tenant_id
     JOIN users u ON u.id = ep.user_id AND u.tenant_id = ep.tenant_id
     WHERE sa.tenant_id = $1 AND sa.assigned_date BETWEEN $2 AND $3
     ORDER BY sa.assigned_date ASC, s.start_time ASC`,
    [tenantId, fromDate, toDate],
  );
  return rows;
}

export async function getAssignmentsForEmployee(db: PoolClient, tenantId: string, employeeId: string) {
  const { rows } = await db.query(
    `SELECT sa.*, s.name AS shift_name, s.start_time, s.end_time
     FROM shift_assignments sa
     JOIN shifts s ON s.id = sa.shift_id AND s.tenant_id = sa.tenant_id
     WHERE sa.tenant_id = $1 AND sa.employee_id = $2
     ORDER BY sa.assigned_date DESC
     LIMIT 30`,
    [tenantId, employeeId],
  );
  return rows;
}

// ── Attendance ──

export async function recordCheckIn(db: PoolClient, tenantId: string, employeeId: string) {
  const { rows: openRows } = await db.query(
    `SELECT * FROM attendance_logs
     WHERE tenant_id = $1 AND employee_id = $2 AND check_out IS NULL
     ORDER BY check_in DESC LIMIT 1`,
    [tenantId, employeeId],
  );
  if (openRows.length > 0) {
    return openRows[0];
  }

  const { rows: assignments } = await db.query(
    `SELECT sa.shift_id, s.start_time
     FROM shift_assignments sa
     JOIN shifts s ON s.id = sa.shift_id AND s.tenant_id = sa.tenant_id
     WHERE sa.tenant_id = $1 AND sa.employee_id = $2 AND sa.assigned_date = CURRENT_DATE`,
    [tenantId, employeeId],
  );

  let shiftId: string | null = null;
  let status = "PRESENT";
  if (assignments.length > 0) {
    shiftId = assignments[0].shift_id;
    const startTime = assignments[0].start_time;
    const nowUtc = new Date().toISOString().slice(11, 19);
    const startPlus15 = new Date(`2000-01-01T${startTime}`);
    startPlus15.setMinutes(startPlus15.getMinutes() + 15);
    const graceUtc = startPlus15.toISOString().slice(11, 19);
    if (nowUtc > graceUtc) {
      status = "LATE";
    }
  }

  const { rows } = await db.query(
    `INSERT INTO attendance_logs (tenant_id, employee_id, shift_id, check_in, status)
     VALUES ($1, $2, $3, now(), $4)
     RETURNING *`,
    [tenantId, employeeId, shiftId, status],
  );
  return rows[0];
}

export async function recordCheckOut(db: PoolClient, tenantId: string, employeeId: string) {
  const { rows: openRows } = await db.query(
    `SELECT * FROM attendance_logs
     WHERE tenant_id = $1 AND employee_id = $2 AND check_out IS NULL
     ORDER BY check_in DESC LIMIT 1`,
    [tenantId, employeeId],
  );
  if (openRows.length === 0) {
    const err = new Error("No active check-in found for this employee");
    (err as any).statusCode = 400;
    throw err;
  }

  const row = openRows[0];
  const checkIn = new Date(row.check_in);
  const checkOut = new Date();
  const minutesWorked = (checkOut.getTime() - checkIn.getTime()) / 60000;

  let status = row.status;
  if (status !== "LATE") {
    if (minutesWorked < 240) status = "HALF_DAY";
    else status = "PRESENT";
  }

  const { rows } = await db.query(
    `UPDATE attendance_logs
     SET check_out = $1, status = $2
     WHERE id = $3 AND tenant_id = $4
     RETURNING *`,
    [checkOut.toISOString(), status, row.id, tenantId],
  );
  return rows[0];
}

export async function getAttendance(db: PoolClient, tenantId: string, date: string) {
  const { rows } = await db.query(
    `SELECT al.*, u.full_name AS employee_name, u.email, ep.employee_code,
            s.name AS shift_name
     FROM attendance_logs al
     JOIN employee_profiles ep ON ep.id = al.employee_id AND ep.tenant_id = al.tenant_id
     JOIN users u ON u.id = ep.user_id AND u.tenant_id = ep.tenant_id
     LEFT JOIN shifts s ON s.id = al.shift_id AND s.tenant_id = al.tenant_id
     WHERE al.tenant_id = $1 AND date(al.check_in AT TIME ZONE 'UTC') = $2
     ORDER BY al.check_in ASC`,
    [tenantId, date],
  );
  return rows;
}

export async function getAttendanceSummary(db: PoolClient, tenantId: string) {
  const today = new Date().toISOString().slice(0, 10);

  const { rows: scheduled } = await db.query(
    `SELECT COUNT(*)::int AS count FROM shift_assignments
     WHERE tenant_id = $1 AND assigned_date = $2`,
    [tenantId, today],
  );

  const { rows: attendance } = await db.query(
    `SELECT status, COUNT(*)::int AS count
     FROM attendance_logs
     WHERE tenant_id = $1 AND date(check_in AT TIME ZONE 'UTC') = $2
     GROUP BY status`,
    [tenantId, today],
  );

  const counts: Record<string, number> = {};
  for (const a of attendance) {
    counts[a.status] = a.count;
  }

  const present = (counts["PRESENT"] ?? 0) + (counts["LATE"] ?? 0) + (counts["HALF_DAY"] ?? 0);
  return {
    date: today,
    scheduledCount: scheduled[0].count,
    presentCount: present,
    lateCount: counts["LATE"] ?? 0,
    absentCount: Math.max(scheduled[0].count - present, 0),
  };
}
