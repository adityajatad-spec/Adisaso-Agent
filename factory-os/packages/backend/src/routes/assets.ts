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

router.post("/", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, assetType, location, serialNumber, metadata } = req.body;
    if (!name) { res.status(400).json({ error: "name is required" }); return; }
    const asset = await assetService.createAsset(req.db!, req.tenant!.id, { name, assetType, location, serialNumber, metadata });
    res.status(201).json(asset);
  } catch (err) { next(err); }
});

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assets = await assetService.getAssets(req.db!, req.tenant!.id);
    res.json(assets);
  } catch (err) { next(err); }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const asset = await assetService.getAssetById(req.db!, req.tenant!.id, req.params.id);
    if (!asset) { res.status(404).json({ error: "Asset not found" }); return; }
    const [schedules, logs, tools] = await Promise.all([
      assetService.getSchedulesForAsset(req.db!, req.tenant!.id, req.params.id),
      assetService.getMaintenanceHistory(req.db!, req.tenant!.id, req.params.id),
      req.db!.query(`SELECT * FROM tools WHERE tenant_id = $1 AND asset_id = $2 ORDER BY name`, [req.tenant!.id, req.params.id]).then(r => r.rows),
    ]);
    res.json({ ...asset, schedules, maintenanceLogs: logs, tools });
  } catch (err) { next(err); }
});

router.patch("/:id/status", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body;
    if (!status) { res.status(400).json({ error: "status is required" }); return; }
    const asset = await assetService.updateAssetStatus(req.db!, req.tenant!.id, req.params.id, status);
    if (!asset) { res.status(404).json({ error: "Asset not found" }); return; }
    res.json(asset);
  } catch (err) { next(err); }
});

router.post("/:id/schedules", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, description, frequencyType, frequencyValue, checklist } = req.body;
    if (!title || !frequencyType || !frequencyValue) { res.status(400).json({ error: "title, frequencyType, and frequencyValue are required" }); return; }
    const schedule = await assetService.createMaintenanceSchedule(req.db!, req.tenant!.id, req.params.id, { title, description, frequencyType, frequencyValue, checklist });
    res.status(201).json(schedule);
  } catch (err) { next(err); }
});

router.get("/:id/schedules", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schedules = await assetService.getSchedulesForAsset(req.db!, req.tenant!.id, req.params.id);
    res.json(schedules);
  } catch (err) { next(err); }
});

router.post("/:id/maintenance/start", requireOperatorOrAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, description, scheduleId, startTime } = req.body;
    if (!type) { res.status(400).json({ error: "type is required" }); return; }
    const log = await assetService.startMaintenance(req.db!, req.tenant!.id, req.params.id, { type, description, scheduleId, startTime, performedBy: req.user!.userId });
    res.status(201).json(log);
  } catch (err) { next(err); }
});

export default router;
