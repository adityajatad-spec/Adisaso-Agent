import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as materialService from "../services/materialService.js";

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
  "/lots",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const materialId = req.query.materialId as string | undefined;
      const lots = await materialService.getLots(
        req.db!,
        req.tenant!.id,
        materialId,
      );
      res.json(lots);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/lots",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { materialId, lotNumber, supplierName, quantityReceived, testCertificateNumber, testCertificateUrl, notes } = req.body;
      if (!materialId || !lotNumber || !quantityReceived) {
        res.status(400).json({ error: "materialId, lotNumber, and quantityReceived are required" });
        return;
      }
      const lot = await materialService.receiveLot(
        req.db!,
        req.tenant!.id,
        { materialId, lotNumber, supplierName, quantityReceived, testCertificateNumber, testCertificateUrl, notes },
      );
      res.status(201).json(lot);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/issues",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workOrderId = req.query.workOrderId as string | undefined;
      const issues = await materialService.getIssueHistory(
        req.db!,
        req.tenant!.id,
        workOrderId,
      );
      res.json(issues);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/issues",
  requireOperatorOrAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { lotId, workOrderId, issuedBy, quantity, notes } = req.body;
      if (!lotId || !issuedBy || !quantity) {
        res.status(400).json({ error: "lotId, issuedBy, and quantity are required" });
        return;
      }
      const issue = await materialService.issueMaterial(
        req.db!,
        req.tenant!.id,
        { lotId, workOrderId, issuedBy, quantity, notes },
      );
      res.status(201).json(issue);
    } catch (err: any) {
      if (err.message?.startsWith("Insufficient quantity") || err.message === "Lot not found") {
        res.status(400).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);

router.get(
  "/traceability/:workOrderId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const trace = await materialService.getTraceability(
        req.db!,
        req.tenant!.id,
        req.params.workOrderId,
      );
      res.json(trace);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const material = await materialService.getMaterialById(
        req.db!,
        req.tenant!.id,
        req.params.id,
      );
      if (!material) {
        res.status(404).json({ error: "Material not found" });
        return;
      }
      res.json(material);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const materials = await materialService.getMaterials(
        req.db!,
        req.tenant!.id,
      );
      res.json(materials);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/",
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, code, unit, attributes, minStockLevel } = req.body;
      if (!name) {
        res.status(400).json({ error: "name is required" });
        return;
      }
      const material = await materialService.createMaterial(
        req.db!,
        req.tenant!.id,
        { name, code, unit, attributes, minStockLevel },
      );
      res.status(201).json(material);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
