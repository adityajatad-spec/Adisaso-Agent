import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import {
  createWorkOrder,
  getWorkOrderById,
  getAllWorkOrders,
  updateWorkOrderStatus,
  startStep,
  completeStep,
} from "../services/workOrderService.js";
import { logProduction } from "../services/productionService.js";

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
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        processDefinitionId,
        orderNumber,
        customerPo,
        partNumber,
        quantityOrdered,
        priority,
      } = req.body;

      if (!processDefinitionId || !orderNumber) {
        res.status(400).json({
          error: "processDefinitionId and orderNumber are required",
        });
        return;
      }

      const workOrder = await createWorkOrder(
        req.db!,
        req.tenant!.id,
        req.user!.userId,
        {
          processDefinitionId,
          orderNumber,
          customerPo,
          partNumber,
          quantityOrdered: quantityOrdered ?? 0,
          priority,
        },
      );
      res.status(201).json(workOrder);
    } catch (err: any) {
      if (err?.code === "23505") {
        res.status(409).json({ error: "Order number already exists" });
        return;
      }
      next(err);
    }
  },
);

router.get(
  "/",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = {
        status: req.query.status as string | undefined,
        processDefinitionId: req.query
          .processDefinitionId as string | undefined,
      };
      const workOrders = await getAllWorkOrders(
        req.db!,
        req.tenant!.id,
        filters,
      );
      res.json(workOrders);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workOrder = await getWorkOrderById(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!workOrder) {
        res.status(404).json({ error: "Work order not found" });
        return;
      }
      res.json(workOrder);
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
      const workOrder = await updateWorkOrderStatus(
        req.db!,
        req.tenant!.id,
        req.params.id,
        status,
      );
      if (!workOrder) {
        res.status(404).json({ error: "Work order not found" });
        return;
      }
      res.json(workOrder);
    } catch (err: any) {
      if (err.statusCode) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

router.post(
  "/:id/steps/:stepRoutingId/start",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const routing = await startStep(
        req.db!,
        req.tenant!.id,
        req.params.id,
        req.params.stepRoutingId,
        req.user!.userId,
      );
      res.json(routing);
    } catch (err: any) {
      if (err.statusCode) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

router.post(
  "/:id/steps/:stepRoutingId/complete",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const routing = await completeStep(
        req.db!,
        req.tenant!.id,
        req.params.id,
        req.params.stepRoutingId,
        req.body.notes,
      );
      res.json(routing);
    } catch (err: any) {
      if (err.statusCode) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

router.post(
  "/:id/steps/:stepRoutingId/production-log",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { goodQuantity, rejectQuantity, notes } = req.body;
      if (goodQuantity == null) {
        res.status(400).json({ error: "goodQuantity is required" });
        return;
      }
      const log = await logProduction(
        req.db!,
        req.tenant!.id,
        req.user!.userId,
        {
          workOrderId: req.params.id,
          stepRoutingId: req.params.stepRoutingId,
          goodQuantity,
          rejectQuantity: rejectQuantity ?? 0,
          notes,
        },
      );
      res.status(201).json(log);
    } catch (err: any) {
      if (err.statusCode) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

export default router;
