import { Router } from "express";
import { body, validationResult } from "express-validator";
import type { Request, Response, NextFunction } from "express";
import {
  createUser,
  getUserByEmail,
  getUserById,
  validatePassword,
} from "../services/userService.js";
import { authMiddleware, signToken } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";

const router: Router = Router();

router.post(
  "/signup",
  body("email").isEmail().normalizeEmail(),
  body("password").isLength({ min: 8 }),
  body("fullName").isLength({ min: 1 }).trim(),
  async (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    try {
      const { email, password, fullName } = req.body;
      const tenantId = req.tenant!.id;
      const db = req.db!;

      const user = await createUser(db, tenantId, email, password, fullName);
      const token = signToken({
        userId: user.id,
        tenantId: user.tenantId,
        role: user.role,
        email: user.email,
      });

      res.status(201).json({ token, user });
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
  "/login",
  body("email").isEmail().normalizeEmail(),
  body("password").isLength({ min: 1 }),
  async (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    try {
      const { email, password } = req.body;
      const tenantId = req.tenant!.id;
      const db = req.db!;

      const user = await getUserByEmail(db, tenantId, email);
      if (!user || !(await validatePassword(user, password))) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const safeUser = {
        id: user.id,
        tenantId: user.tenant_id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        createdAt: user.created_at,
      };

      const token = signToken({
        userId: user.id,
        tenantId: user.tenant_id,
        role: user.role,
        email: user.email,
      });

      res.json({ token, user: safeUser });
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/me",
  authMiddleware,
  enforceTenantMatch,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const db = req.db!;
      const user = await getUserById(db, req.user!.tenantId, req.user!.userId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      res.json(user);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
