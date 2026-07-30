import type { Tenant } from "@factory-os/shared";
import type { PoolClient } from "pg";

export interface AuthPayload {
  userId: string;
  tenantId: string;
  role: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      tenant?: Tenant;
      db?: PoolClient;
      user?: AuthPayload;
    }
  }
}
