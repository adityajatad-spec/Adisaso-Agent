import type { Request, Response, NextFunction } from "express";
import {
  createTenant,
  getTenantById,
} from "../services/tenantService.js";

export async function createTenantHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { name, subdomain, industryType } = req.body;
    if (!name || !subdomain) {
      res.status(400).json({ error: "name and subdomain are required" });
      return;
    }
    const tenant = await createTenant(name, subdomain, industryType);
    res.status(201).json(tenant);
  } catch (err: any) {
    if (err?.code === "23505") {
      res.status(409).json({ error: "Subdomain already exists" });
      return;
    }
    next(err);
  }
}

export async function getTenantByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const tenant = await getTenantById(req.params.id);
    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }
    res.json(tenant);
  } catch (err) {
    next(err);
  }
}
