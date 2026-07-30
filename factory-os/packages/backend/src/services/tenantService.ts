import pool from "../db/pool.js";
import type { Tenant } from "@factory-os/shared";

function rowToTenant(row: Record<string, unknown>): Tenant {
  return {
    id: row.id as string,
    name: row.name as string,
    subdomain: row.subdomain as string,
    industryType: row.industry_type as string | undefined,
    isActive: row.is_active as boolean,
    configuration: row.configuration as Record<string, unknown>,
    createdAt: row.created_at as string,
  };
}

export async function createTenant(
  name: string,
  subdomain: string,
  industryType?: string,
): Promise<Tenant> {
  const { rows } = await pool.query(
    `INSERT INTO tenants (name, subdomain, industry_type)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [name, subdomain, industryType ?? null],
  );
  return rowToTenant(rows[0]);
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  const { rows } = await pool.query(
    `SELECT * FROM tenants WHERE id = $1`,
    [id],
  );
  return rows.length > 0 ? rowToTenant(rows[0]) : null;
}

export async function getTenantBySubdomain(
  subdomain: string,
): Promise<Tenant | null> {
  const { rows } = await pool.query(
    `SELECT * FROM tenants WHERE subdomain = $1`,
    [subdomain],
  );
  return rows.length > 0 ? rowToTenant(rows[0]) : null;
}
