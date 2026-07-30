import type { Request, Response, NextFunction } from "express";
import pool from "../db/pool.js";

const SKIP_PATHS = new Set(["/api/tenants"]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function tenantContext(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (SKIP_PATHS.has(req.path) && req.method === "POST") {
    return next();
  }

  const identifier = req.headers["x-tenant-id"] as string | undefined;
  if (!identifier) {
    res.status(400).json({ error: "Missing tenant identifier" });
    return;
  }

  try {
    const isUuid = UUID_RE.test(identifier);
    const query = isUuid
      ? `SELECT * FROM tenants WHERE id = $1 AND is_active = true`
      : `SELECT * FROM tenants WHERE subdomain = $1 AND is_active = true`;

    const { rows } = await pool.query(query, [identifier]);

    if (rows.length === 0) {
      res.status(404).json({ error: "Tenant not found or inactive" });
      return;
    }

    const row = rows[0];
    req.tenant = {
      id: row.id,
      name: row.name,
      subdomain: row.subdomain,
      industryType: row.industry_type,
      isActive: row.is_active,
      configuration: row.configuration,
      createdAt: row.created_at,
    };

    next();
  } catch (err) {
    next(err);
  }
}
