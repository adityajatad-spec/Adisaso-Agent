import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import {
  createProcess,
  getProcessById,
  getAllProcesses,
  updateProcess,
  deleteProcess,
} from "../services/processService.js";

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

router.post(
  "/",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, description, steps } = req.body;
      if (!name) {
        res.status(400).json({ error: "name is required" });
        return;
      }
      const process = await createProcess(req.db!, req.tenant!.id, {
        name,
        description,
        steps,
      });
      res.status(201).json(process);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const processes = await getAllProcesses(req.db!, req.tenant!.id);
      res.json(processes);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const process = await getProcessById(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!process) {
        res.status(404).json({ error: "Process not found" });
        return;
      }
      res.json(process);
    } catch (err) {
      next(err);
    }
  },
);

router.put(
  "/:id",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, description, steps } = req.body;
      const process = await updateProcess(
        req.db!,
        req.tenant!.id,
        req.params.id,
        { name, description, steps },
      );
      if (!process) {
        res.status(404).json({ error: "Process not found" });
        return;
      }
      res.json(process);
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/:id",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await deleteProcess(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!deleted) {
        res.status(404).json({ error: "Process not found" });
        return;
      }
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

export default router;
