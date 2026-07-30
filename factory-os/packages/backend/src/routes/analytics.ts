import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as analyticsService from "../services/analyticsService.js";

const router: Router = Router();

router.use(authMiddleware);
router.use(enforceTenantMatch);

router.get(
  "/kpi",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kpi = await analyticsService.getDashboardKpi(
        req.db!,
        req.tenant!.id,
      );
      res.json(kpi);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/andon",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await analyticsService.getAndonBoard(
        req.db!,
        req.tenant!.id,
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/production-chart",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 7;
      const data = await analyticsService.getDailyProductionChart(
        req.db!,
        req.tenant!.id,
        days,
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/downtime-pareto",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 7;
      const data = await analyticsService.getDowntimePareto(
        req.db!,
        req.tenant!.id,
        days,
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
