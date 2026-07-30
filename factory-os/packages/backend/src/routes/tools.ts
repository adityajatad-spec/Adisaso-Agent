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

router.post("/", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, toolType, serialNumber, location, totalLifeExpected, calibrationDueDate } = req.body;
    if (!name) { res.status(400).json({ error: "name is required" }); return; }
    const tool = await assetService.createTool(req.db!, req.tenant!.id, { name, toolType, serialNumber, location, totalLifeExpected, calibrationDueDate });
    res.status(201).json(tool);
  } catch (err) { next(err); }
});

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tools = await assetService.getTools(req.db!, req.tenant!.id);
    res.json(tools);
  } catch (err) { next(err); }
});

router.patch("/:id/issue", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { assetId } = req.body;
    if (!assetId) { res.status(400).json({ error: "assetId is required" }); return; }
    const tool = await assetService.issueTool(req.db!, req.tenant!.id, req.params.id, assetId);
    res.json(tool);
  } catch (err: any) {
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

router.patch("/:id/return", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tool = await assetService.returnTool(req.db!, req.tenant!.id, req.params.id);
    res.json(tool);
  } catch (err: any) {
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

router.patch("/:id/calibrate", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { calibrationDueDate } = req.body;
    if (!calibrationDueDate) { res.status(400).json({ error: "calibrationDueDate is required" }); return; }
    const tool = await assetService.logCalibration(req.db!, req.tenant!.id, req.params.id, calibrationDueDate);
    res.json(tool);
  } catch (err: any) {
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

export default router;
