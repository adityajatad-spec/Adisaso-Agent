import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as inspectionService from "../services/inspectionService.js";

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

function requireOperatorOrAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.user?.role !== "admin" && req.user?.role !== "operator") {
    res.status(403).json({ error: "Operator or admin access required" });
    return;
  }
  next();
}

router.post(
  "/templates",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { processStepId, name, checks } = req.body;
      if (!processStepId || !name || !checks) {
        res
          .status(400)
          .json({ error: "processStepId, name, and checks are required" });
        return;
      }
      const template = await inspectionService.createTemplate(
        req.db!,
        req.tenant!.id,
        { processStepId, name, checks },
      );
      res.status(201).json(template);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/templates/:stepId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const templates = await inspectionService.getTemplatesByStep(
        req.db!,
        req.tenant!.id,
        req.params.stepId,
      );
      res.json(templates);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/results",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workOrderId, stepRoutingId, templateId, result, overallResult, notes } = req.body;
      if (!workOrderId || !stepRoutingId || !result || !overallResult) {
        res
          .status(400)
          .json({ error: "workOrderId, stepRoutingId, result, and overallResult are required" });
        return;
      }
      const inspection = await inspectionService.logResult(
        req.db!,
        req.tenant!.id,
        {
          workOrderId,
          stepRoutingId,
          templateId,
          inspectorId: req.user!.userId,
          result,
          overallResult,
          notes,
        },
      );
      res.status(201).json(inspection);
    } catch (err: any) {
      if (err.statusCode) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

router.get(
  "/results/:workOrderId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const results = await inspectionService.getResultsForWorkOrder(
        req.db!,
        req.tenant!.id,
        req.params.workOrderId,
      );
      res.json(results);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
