import bcrypt from "bcryptjs";
import type { PoolClient } from "pg";

const SALT_ROUNDS = 10;

export interface UserRow {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  created_at: string;
}

export interface SafeUser {
  id: string;
  tenantId: string;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
}

function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function createUser(
  db: PoolClient,
  tenantId: string,
  email: string,
  password: string,
  fullName: string,
  role?: string,
): Promise<SafeUser> {
  const { rows: countRows } = await db.query(
    `SELECT COUNT(*)::int AS count FROM users WHERE tenant_id = $1`,
    [tenantId],
  );
  const isFirstUser = countRows[0].count === 0;
  const resolvedRole = role ?? (isFirstUser ? "admin" : "operator");

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const { rows } = await db.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [tenantId, email, passwordHash, fullName, resolvedRole],
    );
    return toSafeUser(rows[0]);
  } catch (err: any) {
    if (err?.code === "23505") {
      const conflict = new Error("Email already exists in this tenant");
      (conflict as any).statusCode = 409;
      throw conflict;
    }
    throw err;
  }
}

export async function getUserByEmail(
  db: PoolClient,
  tenantId: string,
  email: string,
): Promise<UserRow | null> {
  const { rows } = await db.query(
    `SELECT * FROM users WHERE tenant_id = $1 AND email = $2`,
    [tenantId, email],
  );
  return rows.length > 0 ? rows[0] : null;
}

export async function getUserById(
  db: PoolClient,
  tenantId: string,
  userId: string,
): Promise<SafeUser | null> {
  const { rows } = await db.query(
    `SELECT id, tenant_id, email, full_name, role, created_at
     FROM users WHERE tenant_id = $1 AND id = $2`,
    [tenantId, userId],
  );
  return rows.length > 0 ? toSafeUser(rows[0]) : null;
}

export async function validatePassword(
  user: UserRow,
  password: string,
): Promise<boolean> {
  return bcrypt.compare(password, user.password_hash);
}

export async function getAllUsers(
  db: PoolClient,
  tenantId: string,
): Promise<SafeUser[]> {
  const { rows } = await db.query(
    `SELECT id, tenant_id, email, full_name, role, created_at
     FROM users WHERE tenant_id = $1`,
    [tenantId],
  );
  return rows.map(toSafeUser);
}
