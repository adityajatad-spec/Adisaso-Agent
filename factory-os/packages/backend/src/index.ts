import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import pool from "./db/pool.js";
import { tenantContext } from "./middleware/tenantContext.js";
import { database } from "./middleware/database.js";
import { createTenantHandler, getTenantByIdHandler } from "./routes/tenants.js";
import authRouter from "./routes/auth.js";
import processRouter from "./routes/processes.js";
import workOrderRouter from "./routes/workOrders.js";
import downtimeRouter from "./routes/downtime.js";
import inspectionRouter from "./routes/inspections.js";
import ncRouter from "./routes/nonConformances.js";
import materialRouter from "./routes/materials.js";
import analyticsRouter from "./routes/analytics.js";
import assetRouter from "./routes/assets.js";
import toolRouter from "./routes/tools.js";
import maintenanceRouter from "./routes/maintenance.js";
import workforceRouter from "./routes/workforce.js";
import onboardingRouter from "./routes/onboarding.js";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(cors());
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());

app.post("/api/tenants", createTenantHandler);

app.use("/api", tenantContext);
app.use("/api", database);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/tenant-test", (req, res) => {
  if (!req.tenant) {
    res.status(400).json({ error: "No tenant context" });
    return;
  }
  res.json({ tenant: req.tenant });
});

app.get("/api/tenants/:id", getTenantByIdHandler);

app.use("/api/auth", authRouter);
app.use("/api/processes", processRouter);
app.use("/api/work-orders", workOrderRouter);
app.use("/api/downtime", downtimeRouter);
app.use("/api/inspections", inspectionRouter);
app.use("/api/non-conformances", ncRouter);
app.use("/api/materials", materialRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/assets", assetRouter);
app.use("/api/tools", toolRouter);
app.use("/api/maintenance", maintenanceRouter);
app.use("/api", workforceRouter);
app.use("/api/onboarding", onboardingRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err.statusCode ?? 500;
  console.error(`[error] ${status}`, err.message || err);
  res.status(status).json({ error: err.message || "Internal server error" });
});

pool.query("SELECT 1").then(() => {
  console.log("[db] Database connected");
}).catch((err) => {
  console.error("[db] Database connection failed:", err.message);
});

app.listen(PORT, () => {
  console.log(`[factory-os] Backend running on port ${PORT}`);
});
