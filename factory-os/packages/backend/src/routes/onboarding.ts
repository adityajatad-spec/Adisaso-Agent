import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as onboardingService from "../services/aiOnboardingService.js";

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

router.get("/status", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await onboardingService.getOnboardingStatus(req.db!, req.tenant!.id);
    res.json(status);
  } catch (err) { next(err); }
});

router.post("/chat", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { message, history } = req.body;
    if (typeof message !== "string" || message.trim().length === 0) {
      res.status(400).json({ error: "message is required" });
      return;
    }
    const result = await onboardingService.processOnboardingMessage(
      req.db!,
      req.tenant!.id,
      message,
      Array.isArray(history) ? history : [],
    );
    res.json(result);
  } catch (err) {
    console.error("[onboarding] Failed:", err);
    res.status(500).json({
      reply: "Something went wrong while processing your request. Please try again.",
      action: "chat",
      data: null,
      onboarded: false,
    });
  }
});

export default router;
