import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as assetService from "../services/assetService.js";

const router: Router = Router();

router.use(authMiddleware);
router.use(enforceTenantMatch);

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}

function requireOperatorOrAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin" && req.user?.role !== "operator") {
    res.status(403).json({ error: "Operator or admin access required" });
    return;
  }
  next();
}

router.get("/active-count", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await assetService.getActiveMaintenanceCount(req.db!, req.tenant!.id);
    res.json({ count });
  } catch (err) { next(err); }
});

router.get("/overdue", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const overdue = await assetService.getOverdueSchedules(req.db!, req.tenant!.id);
    res.json(overdue);
  } catch (err) { next(err); }
});

router.patch("/:logId/complete", requireOperatorOrAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { findings, actionsTaken, partsUsed, endTime } = req.body;
    const log = await assetService.completeMaintenance(req.db!, req.tenant!.id, req.params.logId, { findings, actionsTaken, partsUsed, endTime });
    res.json(log);
  } catch (err: any) {
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

export default router;
