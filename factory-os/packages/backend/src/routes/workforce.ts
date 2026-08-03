import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { enforceTenantMatch } from "../middleware/enforceTenantMatch.js";
import * as workforceService from "../services/workforceService.js";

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

function requireOperatorOrAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin" && req.user?.role !== "operator") {
    res.status(403).json({ error: "Operator or admin access required" });
    return;
  }
  next();
}

// ── Employees ──

router.post("/employees", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, email, fullName, password, employeeCode, phone, dateOfBirth, hireDate } = req.body;
    if (!employeeCode) { res.status(400).json({ error: "employeeCode is required" }); return; }
    const employee = await workforceService.createEmployee(req.db!, req.tenant!.id, { userId, email, fullName, password, employeeCode, phone, dateOfBirth, hireDate });
    res.status(201).json(employee);
  } catch (err: any) {
    if (err.code === "23505") { res.status(409).json({ error: "Employee code already in use" }); return; }
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

router.get("/employees", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employees = await workforceService.getEmployees(req.db!, req.tenant!.id);
    res.json(employees);
  } catch (err) { next(err); }
});

router.get("/employees/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = await workforceService.getEmployeeById(req.db!, req.tenant!.id, req.params.id);
    if (!employee) { res.status(404).json({ error: "Employee not found" }); return; }
    const [skills, assignments, attendance] = await Promise.all([
      workforceService.getSkills(req.db!, req.tenant!.id, req.params.id),
      workforceService.getAssignmentsForEmployee(req.db!, req.tenant!.id, req.params.id),
      req.db!.query(
        `SELECT al.*, s.name AS shift_name
         FROM attendance_logs al
         LEFT JOIN shifts s ON s.id = al.shift_id AND s.tenant_id = al.tenant_id
         WHERE al.tenant_id = $1 AND al.employee_id = $2
         ORDER BY al.check_in DESC
         LIMIT 30`,
        [req.tenant!.id, req.params.id],
      ).then(r => r.rows),
    ]);
    res.json({ ...employee, skills, assignments, attendanceHistory: attendance });
  } catch (err) { next(err); }
});

router.post("/employees/:id/skills", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { skillName, certificationNumber, issuedDate, expiryDate } = req.body;
    if (!skillName) { res.status(400).json({ error: "skillName is required" }); return; }
    const skill = await workforceService.addSkill(req.db!, req.tenant!.id, req.params.id, { skillName, certificationNumber, issuedDate, expiryDate });
    res.status(201).json(skill);
  } catch (err) { next(err); }
});

// ── Shifts ──

router.post("/shifts", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, startTime, endTime, isActive } = req.body;
    if (!name || !startTime || !endTime) { res.status(400).json({ error: "name, startTime, and endTime are required" }); return; }
    const shift = await workforceService.createShift(req.db!, req.tenant!.id, { name, startTime, endTime, isActive });
    res.status(201).json(shift);
  } catch (err) { next(err); }
});

router.get("/shifts", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shifts = await workforceService.getShifts(req.db!, req.tenant!.id);
    res.json(shifts);
  } catch (err) { next(err); }
});

router.post("/shifts/assign", requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { employeeId, shiftId, assignedDate } = req.body;
    if (!employeeId || !shiftId || !assignedDate) { res.status(400).json({ error: "employeeId, shiftId, and assignedDate are required" }); return; }
    const assignment = await workforceService.assignShift(req.db!, req.tenant!.id, { employeeId, shiftId, assignedDate });
    res.status(201).json(assignment);
  } catch (err: any) {
    if (err.code === "23503") { res.status(400).json({ error: "Invalid employee or shift" }); return; }
    next(err);
  }
});

// ── Attendance ──

router.get("/attendance", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const date = (req.query.date as string) ?? new Date().toISOString().slice(0, 10);
    const attendance = await workforceService.getAttendance(req.db!, req.tenant!.id, date);
    res.json(attendance);
  } catch (err) { next(err); }
});

router.get("/attendance/summary", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await workforceService.getAttendanceSummary(req.db!, req.tenant!.id);
    res.json(summary);
  } catch (err) { next(err); }
});

router.post("/attendance/check-in", requireOperatorOrAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    let employeeId = req.body.employeeId;
    if (!employeeId) {
      const profile = await workforceService.getEmployeeByUserId(req.db!, req.tenant!.id, req.user!.userId);
      if (!profile) { res.status(400).json({ error: "No employee profile found for the current user" }); return; }
      employeeId = profile.id;
    }
    const log = await workforceService.recordCheckIn(req.db!, req.tenant!.id, employeeId);
    res.status(201).json(log);
  } catch (err) { next(err); }
});

router.post("/attendance/check-out", requireOperatorOrAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    let employeeId = req.body.employeeId;
    if (!employeeId) {
      const profile = await workforceService.getEmployeeByUserId(req.db!, req.tenant!.id, req.user!.userId);
      if (!profile) { res.status(400).json({ error: "No employee profile found for the current user" }); return; }
      employeeId = profile.id;
    }
    const log = await workforceService.recordCheckOut(req.db!, req.tenant!.id, employeeId);
    res.json(log);
  } catch (err: any) {
    if (err.statusCode) { res.status(err.statusCode).json({ error: err.message }); return; }
    next(err);
  }
});

export default router;
