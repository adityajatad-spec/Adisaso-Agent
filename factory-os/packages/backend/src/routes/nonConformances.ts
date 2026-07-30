import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as ncService from "../services/ncService.js";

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
  "/",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workOrderId, stepRoutingId, ncType, severity, description, imageUrls } = req.body;
      if (!workOrderId || !ncType || !severity || !description) {
        res
          .status(400)
          .json({ error: "workOrderId, ncType, severity, and description are required" });
        return;
      }
      const nc = await ncService.createNC(req.db!, req.tenant!.id, {
        workOrderId,
        stepRoutingId,
        reportedBy: req.user!.userId,
        ncType,
        severity,
        description,
        imageUrls,
      });
      res.status(201).json(nc);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nc = await ncService.getNCById(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!nc) {
        res.status(404).json({ error: "Non-conformance not found" });
        return;
      }
      res.json(nc);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/work-order/:workOrderId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ncs = await ncService.getNCsForWorkOrder(
        req.db!,
        req.tenant!.id,
        req.params.workOrderId,
      );
      res.json(ncs);
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/:id/status",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status } = req.body;
      if (!status) {
        res.status(400).json({ error: "status is required" });
        return;
      }
      const nc = await ncService.updateNCStatus(
        req.db!,
        req.tenant!.id,
        req.params.id,
        status,
      );
      if (!nc) {
        res.status(404).json({ error: "Non-conformance not found" });
        return;
      }
      res.json(nc);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/corrective-actions",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { assignedTo, action, dueDate } = req.body;
      if (!action) {
        res.status(400).json({ error: "action is required" });
        return;
      }
      const ca = await ncService.addCorrectiveAction(
        req.db!,
        req.tenant!.id,
        req.params.id,
        { assignedTo, action, dueDate },
      );
      res.status(201).json(ca);
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/:id/corrective-actions/:actionId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, notes } = req.body;
      if (!status) {
        res.status(400).json({ error: "status is required" });
        return;
      }
      const ca = await ncService.updateCorrectiveActionStatus(
        req.db!,
        req.tenant!.id,
        req.params.actionId,
        status,
        notes,
      );
      if (!ca) {
        res.status(404).json({ error: "Corrective action not found" });
        return;
      }
      res.json(ca);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
