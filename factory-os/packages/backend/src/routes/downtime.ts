import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as downtimeService from "../services/downtimeService.js";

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

router.get(
  "/reasons",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reasons = await downtimeService.getReasons(
        req.db!,
        req.tenant!.id,
      );
      res.json(reasons);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/reasons",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { reason, category } = req.body;
      if (!reason) {
        res.status(400).json({ error: "reason is required" });
        return;
      }
      const created = await downtimeService.createReason(
        req.db!,
        req.tenant!.id,
        reason,
        category,
      );
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/reasons/:id",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await downtimeService.deleteReason(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!deleted) {
        res.status(404).json({ error: "Reason not found" });
        return;
      }
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/active",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const events = await downtimeService.getActiveDowntimes(
        req.db!,
        req.tenant!.id,
      );
      res.json(events);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/start",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { machineName, reasonId, notes } = req.body;
      if (!machineName) {
        res.status(400).json({ error: "machineName is required" });
        return;
      }
      const event = await downtimeService.startDowntime(
        req.db!,
        req.tenant!.id,
        machineName,
        reasonId,
        notes,
      );
      res.status(201).json(event);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/end",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const event = await downtimeService.endDowntime(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      res.json(event);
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
  "/history",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const events = await downtimeService.getDowntimeHistory(
        req.db!,
        req.tenant!.id,
        { from: req.query.from as string, to: req.query.to as string },
      );
      res.json(events);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
