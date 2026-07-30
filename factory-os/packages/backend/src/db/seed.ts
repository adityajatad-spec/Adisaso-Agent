import "dotenv/config";
import bcrypt from "bcryptjs";
import pool from "./pool.js";

async function seed() {
  const passwordHash = await bcrypt.hash("admin123", 10);

  // Tenant — find or create
  const { rows: tenantRows } = await pool.query(
    `SELECT id, name, subdomain FROM tenants WHERE subdomain = $1`,
    ["demo"],
  );

  let tenant: { id: string; name: string; subdomain: string };

  if (tenantRows.length > 0) {
    tenant = tenantRows[0];
    console.log(`[seed] Tenant already exists: ${tenant.name} (${tenant.id})`);
  } else {
    const { rows: newTenants } = await pool.query(
      `INSERT INTO tenants (name, subdomain, industry_type)
       VALUES ($1, $2, $3)
       RETURNING id, name, subdomain`,
      ["Demo Factory", "demo", "Precision Manufacturing"],
    );
    tenant = newTenants[0];
    console.log(`[seed] Tenant created: ${tenant.name} (${tenant.id})`);
  }

  // User — find or create
  const { rows: existingUsers } = await pool.query(
    `SELECT id, email, full_name, role FROM users
     WHERE tenant_id = $1 AND email = $2`,
    [tenant.id, "admin@demo.com"],
  );

  if (existingUsers.length > 0) {
    console.log(`[seed] User already exists: ${existingUsers[0].email} (${existingUsers[0].id})`);
  } else {
    const { rows: userRows } = await pool.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name, role`,
      [tenant.id, "admin@demo.com", passwordHash, "Demo Admin", "admin"],
    );
    console.log(`[seed] User created: ${userRows[0].email} (${userRows[0].id})`);
  }

  // Process definition — find or create
  const { rows: existingProcs } = await pool.query(
    `SELECT id, name FROM process_definitions
     WHERE tenant_id = $1 AND name = $2`,
    [tenant.id, "CNC Machining"],
  );

  let processDef: { id: string; name: string };

  if (existingProcs.length > 0) {
    processDef = existingProcs[0];
    console.log(`[seed] Process already exists: ${processDef.name} (${processDef.id})`);
  } else {
    const { rows: procRows } = await pool.query(
      `INSERT INTO process_definitions (tenant_id, name, description)
       VALUES ($1, $2, $3)
       RETURNING id, name`,
      [tenant.id, "CNC Machining", "Standard CNC machining process"],
    );
    processDef = procRows[0];
    console.log(`[seed] Process created: ${processDef.name} (${processDef.id})`);

    await pool.query(
      `INSERT INTO process_steps
         (process_definition_id, tenant_id, sequence_number, name, description, configuration)
       VALUES
         ($1, $2, 1, 'Material Issue', 'Issue raw material from inventory', '{}'),
         ($1, $2, 2, 'CNC Milling', 'CNC milling operation', $3),
         ($1, $2, 3, 'Deburring', 'Remove sharp edges and burrs', '{}'),
         ($1, $2, 4, 'Final Inspection', 'Quality control inspection', $4)`,
      [
        processDef.id,
        tenant.id,
        JSON.stringify({ expectedCycleTimeMin: 15 }),
        JSON.stringify({ checklist: ["dimensions", "surface finish", "threads"] }),
      ],
    );
    console.log("[seed] Process steps created");
  }

  // Downtime reasons (INSERT with sub-select to avoid conflicts)
  const { rows: existingReasons } = await pool.query(
    `SELECT reason FROM downtime_reasons WHERE tenant_id = $1`,
    [tenant.id],
  );
  const existingReasonSet = new Set(existingReasons.map((r: { reason: string }) => r.reason));
  const reasonsToInsert = [
    { reason: "Power failure", category: "Unplanned" },
    { reason: "No raw material", category: "Unplanned" },
    { reason: "Machine breakdown", category: "Unplanned" },
    { reason: "Die/mold change", category: "Setup" },
    { reason: "Planned maintenance", category: "Planned" },
  ].filter((r) => !existingReasonSet.has(r.reason));

  if (reasonsToInsert.length > 0) {
    for (const r of reasonsToInsert) {
      await pool.query(
        `INSERT INTO downtime_reasons (tenant_id, reason, category) VALUES ($1, $2, $3)`,
        [tenant.id, r.reason, r.category],
      );
    }
    console.log(`[seed] Downtime reasons created: ${reasonsToInsert.length}`);
  } else {
    console.log("[seed] Downtime reasons already exist, skipped");
  }

  // Inspection template — create if Final Inspection step and template doesn't exist
  const { rows: stepRows } = await pool.query(
    `SELECT ps.id, ps.name
     FROM process_steps ps
     JOIN process_definitions pd ON pd.id = ps.process_definition_id AND pd.tenant_id = ps.tenant_id
     WHERE pd.name = 'CNC Machining' AND pd.tenant_id = $1
     ORDER BY ps.sequence_number`,
    [tenant.id],
  );

  const finalInspectionStep = stepRows.find(
    (s: { id: string; name: string }) => s.name === "Final Inspection",
  );

  if (finalInspectionStep) {
    const { rows: existingTemplates } = await pool.query(
      `SELECT id FROM inspection_templates
       WHERE tenant_id = $1 AND process_step_id = $2 AND name = $3`,
      [tenant.id, finalInspectionStep.id, "Final Inspection - CNC Parts"],
    );

    if (existingTemplates.length === 0) {
      await pool.query(
        `INSERT INTO inspection_templates (tenant_id, process_step_id, name, checks)
         VALUES ($1, $2, $3, $4)`,
        [
          tenant.id,
          finalInspectionStep.id,
          "Final Inspection - CNC Parts",
          JSON.stringify([
            {
              checkName: "Dimension A (mm)",
              type: "numeric",
              specMin: 49.8,
              specMax: 50.2,
              unit: "mm",
              required: true,
            },
            {
              checkName: "Surface Finish",
              type: "pass_fail",
              specMin: null,
              specMax: null,
              unit: null,
              required: true,
            },
            {
              checkName: "Thread Check",
              type: "boolean",
              specMin: null,
              specMax: null,
              unit: null,
              required: true,
            },
          ]),
        ],
      );
      console.log("[seed] Inspection template created for Final Inspection step");
    } else {
      console.log("[seed] Inspection template already exists, skipped");
    }
  } else {
    console.log("[seed] Final Inspection step not found, skipping template");
  }

  // Material — find or create
  const { rows: existingMats } = await pool.query(
    `SELECT id, name, code FROM materials
     WHERE tenant_id = $1 AND code = $2`,
    [tenant.id, "AL6061"],
  );

  let mat: { id: string; name: string; code: string };

  if (existingMats.length > 0) {
    mat = existingMats[0];
    console.log(`[seed] Material already exists: ${mat.name} (${mat.id})`);
  } else {
    const { rows: matRows } = await pool.query(
      `INSERT INTO materials (tenant_id, name, code, unit, min_stock_level, current_stock)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, code`,
      [tenant.id, "Aluminum 6061", "AL6061", "kg", 100, 500],
    );
    mat = matRows[0];
    console.log(`[seed] Material created: ${mat.name} (${mat.id}) with stock 500 kg`);
  }

  // Lot — find or create, and ensure stock is correct
  const { rows: existingLots } = await pool.query(
    `SELECT id FROM material_lots
     WHERE tenant_id = $1 AND lot_number = $2`,
    [tenant.id, "LOT-2026-001"],
  );

  if (existingLots.length === 0) {
    // Create lot and update stock via the service logic
    await pool.query(
      `INSERT INTO material_lots (tenant_id, material_id, lot_number, supplier_name, quantity_received, quantity_remaining)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [tenant.id, mat.id, "LOT-2026-001", "Metals Inc", 500, 500],
    );
    console.log("[seed] Material lot created: LOT-2026-001 (500 kg)");
  } else {
    console.log("[seed] Material lot already exists: LOT-2026-001");
  }

  // Ensure material stock reflects lots (idempotent — safe to run multiple times)
  await pool.query(
    `UPDATE materials m
     SET current_stock = (
       SELECT COALESCE(SUM(ml.quantity_remaining), 0)
       FROM material_lots ml
       WHERE ml.material_id = m.id AND ml.tenant_id = m.tenant_id
     )
     WHERE m.tenant_id = $1`,
    [tenant.id],
  );
  console.log("[seed] Material stock synchronized from lots");

  await pool.end();
}

seed().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
