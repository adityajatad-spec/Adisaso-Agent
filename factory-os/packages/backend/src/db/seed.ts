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

  let adminUser: { id: string; email: string; full_name: string; role: string };

  if (existingUsers.length > 0) {
    adminUser = existingUsers[0];
    console.log(`[seed] User already exists: ${adminUser.email} (${adminUser.id})`);
  } else {
    const { rows: userRows } = await pool.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name, role`,
      [tenant.id, "admin@demo.com", passwordHash, "Demo Admin", "admin"],
    );
    adminUser = userRows[0];
    console.log(`[seed] User created: ${adminUser.email} (${adminUser.id})`);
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

  // ── Assets ──
  const { rows: existingAssets } = await pool.query(
    `SELECT id, name FROM assets WHERE tenant_id = $1 AND name = ANY($2)`,
    [tenant.id, ["CNC-01", "Injection Molder-1"]],
  );
  const existingAssetNames = new Set(existingAssets.map((a: { name: string }) => a.name));

  let cncAsset: { id: string; name: string } | undefined = existingAssets.find((a: { name: string }) => a.name === "CNC-01");
  if (!cncAsset && !existingAssetNames.has("CNC-01")) {
    const { rows } = await pool.query(
      `INSERT INTO assets (tenant_id, name, asset_type, serial_number, metadata)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name`,
      [tenant.id, "CNC-01", "CNC Mill", "CNC-2026-001", JSON.stringify({ manufacturer: "Haas", model: "VF-2" })],
    );
    cncAsset = rows[0];
    console.log(`[seed] Asset created: ${cncAsset!.name} (${cncAsset!.id})`);
  } else {
    cncAsset = existingAssets.find((a: { name: string }) => a.name === "CNC-01");
    console.log(`[seed] Asset already exists: CNC-01`);
  }

  if (!existingAssetNames.has("Injection Molder-1")) {
    const { rows } = await pool.query(
      `INSERT INTO assets (tenant_id, name, asset_type, serial_number, metadata)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name`,
      [tenant.id, "Injection Molder-1", "Injection Molder", "IM-2026-001", JSON.stringify({ manufacturer: "Arburg", model: "Allrounder 420" })],
    );
    console.log(`[seed] Asset created: ${rows[0].name} (${rows[0].id})`);
  } else {
    console.log(`[seed] Asset already exists: Injection Molder-1`);
  }

  // ── Maintenance Schedule ──
  if (cncAsset) {
    const { rows: existingSchedules } = await pool.query(
      `SELECT id FROM maintenance_schedules WHERE tenant_id = $1 AND asset_id = $2 AND title = $3`,
      [tenant.id, cncAsset.id, "Monthly CNC spindle check"],
    );
    if (existingSchedules.length === 0) {
      await pool.query(
        `INSERT INTO maintenance_schedules (tenant_id, asset_id, title, description, frequency_type, frequency_value, checklist, next_due_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now() + '7 days'::interval)`,
        [tenant.id, cncAsset.id, "Monthly CNC spindle check", "Check spindle alignment, vibration, and lubrication", "calendar", 30,
         JSON.stringify(["Check spindle runout", "Measure vibration levels", "Verify coolant flow"])],
      );
      console.log("[seed] Maintenance schedule created: Monthly CNC spindle check");
    } else {
      console.log("[seed] Maintenance schedule already exists, skipped");
    }
  }

  // ── Tools ──
  const { rows: existingTools } = await pool.query(
    `SELECT id, name FROM tools WHERE tenant_id = $1 AND name = ANY($2)`,
    [tenant.id, ["End Mill 10mm", "Digital Caliper"]],
  );
  const existingToolNames = new Set(existingTools.map((t: { name: string }) => t.name));

  if (!existingToolNames.has("End Mill 10mm")) {
    await pool.query(
      `INSERT INTO tools (tenant_id, name, tool_type, status, total_life_expected)
       VALUES ($1, $2, $3, $4, $5)`,
      [tenant.id, "End Mill 10mm", "End Mill", "AVAILABLE", 200],
    );
    console.log("[seed] Tool created: End Mill 10mm");
  } else {
    console.log("[seed] Tool already exists: End Mill 10mm");
  }

  if (!existingToolNames.has("Digital Caliper")) {
    await pool.query(
      `INSERT INTO tools (tenant_id, name, tool_type, status, calibration_due_date)
       VALUES ($1, $2, $3, $4, $5)`,
      [tenant.id, "Digital Caliper", "Caliper", "AVAILABLE", "2026-08-30"],
    );
    console.log("[seed] Tool created: Digital Caliper (calibration due 2026-08-30)");
  } else {
    console.log("[seed] Tool already exists: Digital Caliper");
  }

  // ── Workforce: Shifts ──
  const { rows: existingShifts } = await pool.query(
    `SELECT id, name FROM shifts WHERE tenant_id = $1 AND name = ANY($2)`,
    [tenant.id, ["Morning Shift", "Night Shift"]],
  );
  const existingShiftNames = new Set(existingShifts.map((s: { name: string }) => s.name));

  let morningShift: { id: string; name: string } | undefined = existingShifts.find((s: { name: string }) => s.name === "Morning Shift");
  if (!morningShift && !existingShiftNames.has("Morning Shift")) {
    const { rows } = await pool.query(
      `INSERT INTO shifts (tenant_id, name, start_time, end_time)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name`,
      [tenant.id, "Morning Shift", "06:00", "14:00"],
    );
    morningShift = rows[0];
    console.log(`[seed] Shift created: ${morningShift!.name} (${morningShift!.id})`);
  } else {
    morningShift = existingShifts.find((s: { name: string }) => s.name === "Morning Shift");
    console.log("[seed] Shift already exists: Morning Shift");
  }

  if (!existingShiftNames.has("Night Shift")) {
    await pool.query(
      `INSERT INTO shifts (tenant_id, name, start_time, end_time)
       VALUES ($1, $2, $3, $4)`,
      [tenant.id, "Night Shift", "14:00", "22:00"],
    );
    console.log("[seed] Shift created: Night Shift");
  } else {
    console.log("[seed] Shift already exists: Night Shift");
  }

  // ── Workforce: Employee profile for demo admin ──
  const { rows: existingProfiles } = await pool.query(
    `SELECT ep.id, ep.user_id, ep.employee_code
     FROM employee_profiles ep
     WHERE ep.tenant_id = $1 AND ep.user_id = $2`,
    [tenant.id, adminUser.id],
  );

  let adminProfile: { id: string; user_id: string; employee_code: string } | undefined = existingProfiles[0];
  if (!adminProfile) {
    const { rows: profileRows } = await pool.query(
      `INSERT INTO employee_profiles (tenant_id, user_id, employee_code, phone, hire_date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, user_id, employee_code`,
      [tenant.id, adminUser.id, "EMP-001", "+1 555-0100", "2024-01-15"],
    );
    adminProfile = profileRows[0];
    console.log(`[seed] Employee profile created: ${adminProfile!.employee_code} (${adminProfile!.id})`);
  } else {
    console.log(`[seed] Employee profile already exists: ${adminProfile.employee_code}`);
  }

  // ── Workforce: Assign admin to Morning Shift today ──
  if (morningShift && adminProfile) {
    const today = new Date().toISOString().slice(0, 10);
    const { rows: existingAssignments } = await pool.query(
      `SELECT id FROM shift_assignments
       WHERE tenant_id = $1 AND employee_id = $2 AND assigned_date = $3`,
      [tenant.id, adminProfile.id, today],
    );
    if (existingAssignments.length === 0) {
      await pool.query(
        `INSERT INTO shift_assignments (tenant_id, employee_id, shift_id, assigned_date)
         VALUES ($1, $2, $3, $4)`,
        [tenant.id, adminProfile.id, morningShift.id, today],
      );
      console.log(`[seed] Shift assignment created: ${adminProfile.employee_code} → ${morningShift.name} (${today})`);
    } else {
      console.log("[seed] Shift assignment already exists for today");
    }
  }

  // ── Workforce: Skill certification ──
  if (adminProfile) {
    const { rows: existingSkills } = await pool.query(
      `SELECT id FROM skill_certifications
       WHERE tenant_id = $1 AND employee_id = $2 AND skill_name = $3`,
      [tenant.id, adminProfile.id, "CNC Operation"],
    );
    if (existingSkills.length === 0) {
      await pool.query(
        `INSERT INTO skill_certifications (tenant_id, employee_id, skill_name, certification_number, issued_date, expiry_date)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [tenant.id, adminProfile.id, "CNC Operation", "CERT-2026-0001", "2026-08-01", "2027-08-01"],
      );
      console.log("[seed] Skill certification created: CNC Operation (valid 1 year)");
    } else {
      console.log("[seed] Skill certification already exists, skipped");
    }
  }

  await pool.end();
}

seed().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
