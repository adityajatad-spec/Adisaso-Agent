import type { Request, Response, NextFunction } from "express";

export function enforceTenantMatch(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.user || !req.tenant) {
    res
      .status(500)
      .json({ error: "Middleware order error: user or tenant not set" });
    return;
  }

  if (req.user.tenantId !== req.tenant.id) {
    res
      .status(403)
      .json({ error: "Tenant mismatch: token does not belong to this tenant" });
    return;
  }

  next();
}
