import type { Request, Response, NextFunction } from "express";
import pool from "../db/pool.js";

export async function database(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.tenant) {
    return next();
  }

  const client = await pool.connect();

  const cleanup = () => {
    client.release();
  };

  try {
    await client.query("BEGIN");
    await client.query(
      `SET LOCAL app.current_tenant_id = '${req.tenant.id}'`,
    );
    req.db = client;

    let responded = false;

    res.on("finish", async () => {
      if (responded) return;
      responded = true;
      try {
        if (res.statusCode < 400) {
          await client.query("COMMIT");
        } else {
          await client.query("ROLLBACK");
        }
      } catch {
        // ignore commit/rollback errors
      } finally {
        cleanup();
      }
    });

    res.on("close", async () => {
      if (responded) return;
      responded = true;
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore
      } finally {
        cleanup();
      }
    });

    next();
  } catch (err) {
    cleanup();
    next(err);
  }
}
