import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  CircleSlash2,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Tabs from "../components/ui/Tabs";
import Badge from "../components/ui/Badge";
import StatusBadge from "../components/ui/StatusBadge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Select } from "../components/ui/Input";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";
import { attendanceStatus, formatDate } from "../lib/statusMaps";

interface Skill {
  id: string;
  skill_name: string;
  certification_number: string | null;
  issued_date: string | null;
  expiry_date: string | null;
  is_valid: boolean;
}

interface Assignment {
  id: string;
  assigned_date: string;
  shift_name: string;
  start_time: string;
  end_time: string;
}

interface AttendanceRecord {
  id: string;
  check_in: string | null;
  check_out: string | null;
  status: string;
  shift_name: string | null;
}

interface Employee {
  id: string;
  employee_code: string | null;
  phone: string | null;
  date_of_birth: string | null;
  hire_date: string | null;
  email: string;
  full_name: string;
  role: string;
  skills: Skill[];
  assignments: Assignment[];
  attendanceHistory: AttendanceRecord[];
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function EmployeeDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("profile");

  const [showSkillForm, setShowSkillForm] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [certNumber, setCertNumber] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [skillError, setSkillError] = useState("");
  const [skillSubmitting, setSkillSubmitting] = useState(false);

  const [showAssignForm, setShowAssignForm] = useState(false);
  const [assignShiftId, setAssignShiftId] = useState("");
  const [assignDate, setAssignDate] = useState("");
  const [shifts, setShifts] = useState<{ id: string; name: string; start_time: string; end_time: string }[]>([]);
  const [assignError, setAssignError] = useState("");
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

  async function fetchEmployee() {
    setLoading(true);
    try {
      const { data } = await api.get(`/employees/${id}`);
      setEmployee(data);
    } catch {
      setError("Failed to load employee");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) fetchEmployee();
  }, [id]);

  async function handleAddSkill(e: React.FormEvent) {
    e.preventDefault();
    setSkillError("");
    if (!skillName.trim()) {
      setSkillError("Skill name is required");
      return;
    }
    setSkillSubmitting(true);
    try {
      await api.post(`/employees/${id}/skills`, {
        skillName: skillName.trim(),
        certificationNumber: certNumber.trim() || undefined,
        issuedDate: issuedDate || undefined,
        expiryDate: expiryDate || undefined,
      });
      setShowSkillForm(false);
      await fetchEmployee();
    } catch (err: any) {
      setSkillError(err?.response?.data?.error || "Failed to add skill");
    } finally {
      setSkillSubmitting(false);
    }
  }

  async function handleAssignShift(e: React.FormEvent) {
    e.preventDefault();
    setAssignError("");
    if (!assignShiftId || !assignDate) {
      setAssignError("Shift and date are required");
      return;
    }
    setAssignSubmitting(true);
    try {
      await api.post("/shifts/assign", { employeeId: id, shiftId: assignShiftId, assignedDate: assignDate });
      setShowAssignForm(false);
      await fetchEmployee();
    } catch (err: any) {
      setAssignError(err?.response?.data?.error || "Failed to assign shift");
    } finally {
      setAssignSubmitting(false);
    }
  }

  async function openAssignForm() {
    setAssignShiftId("");
    setAssignDate("");
    setAssignError("");
    setShowAssignForm(true);
    try {
      const { data } = await api.get("/shifts");
      setShifts(data);
    } catch {
      // leave empty
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Card>
          <SkeletonText lines={3} />
        </Card>
        <Card>
          <SkeletonText lines={5} />
        </Card>
      </div>
    );
  }

  if (error && !employee) {
    return (
      <Card>
        <EmptyState
          icon={<CircleSlash2 className="h-5 w-5" aria-hidden />}
          title="Failed to load employee"
          description={error}
          action={
            <Button variant="outline" onClick={() => navigate("/employees")} iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              Back to Employees
            </Button>
          }
        />
      </Card>
    );
  }

  if (!employee) return null;

  const attendanceColumns: Column<AttendanceRecord>[] = [
    {
      header: "Date",
      accessor: (a) => <span className="text-slate-800">{a.check_in ? formatDate(a.check_in) : "—"}</span>,
    },
    {
      header: "Check In",
      accessor: (a) => <span className="text-slate-600">{a.check_in ? new Date(a.check_in).toLocaleTimeString() : "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Check Out",
      accessor: (a) => (
        <span className="text-slate-600">
          {a.check_out ? new Date(a.check_out).toLocaleTimeString() : <span className="text-slate-400">in progress</span>}
        </span>
      ),
      hideOnMobile: true,
    },
    { header: "Shift", accessor: (a) => <span className="text-slate-600">{a.shift_name || "—"}</span> },
    { header: "Status", accessor: (a) => <StatusBadge status={a.status} map={attendanceStatus} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <button
          onClick={() => navigate("/employees")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Employees
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setError("")}>
            Dismiss
          </Button>
        </div>
      )}

      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
              {initials(employee.full_name)}
            </span>
            {employee.full_name}
          </span>
        }
        subtitle={
          <>
            {employee.employee_code && <span className="font-mono text-xs">{employee.employee_code}</span>}
            <span className="mx-2 text-slate-300">·</span>
            <span className="capitalize">{employee.role}</span>
            <span className="mx-2 text-slate-300">·</span>
            {employee.email}
          </>
        }
        actions={
          isAdmin && (
            <Button onClick={openAssignForm} iconLeft={<CalendarClock className="h-4 w-4" aria-hidden />}>
              Assign Shift
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "profile", label: <span className="inline-flex items-center gap-1.5"><UserRound className="h-4 w-4" aria-hidden />Profile</span> },
          { value: "skills", label: <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-4 w-4" aria-hidden />Skills ({employee.skills.length})</span> },
          { value: "attendance", label: <span className="inline-flex items-center gap-1.5"><ClipboardList className="h-4 w-4" aria-hidden />Attendance</span> },
          { value: "shifts", label: <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden />Shift Assignments</span> },
        ]}
      />

      {tab === "profile" && (
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Employee Information</h3>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Full Name</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{employee.full_name}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Employee Code</dt>
              <dd className="mt-0.5 font-mono text-sm font-medium text-slate-800">{employee.employee_code || "—"}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{employee.email}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Role</dt>
              <dd className="mt-0.5 text-sm font-medium capitalize text-slate-800">{employee.role}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{employee.phone || "—"}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Hire Date</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{formatDate(employee.hire_date)}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
              <dt className="text-xs text-slate-500">Date of Birth</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{formatDate(employee.date_of_birth)}</dd>
            </div>
          </dl>
        </Card>
      )}

      {tab === "skills" && (
        <Card
          noPadding
          title="Skills & Certifications"
          subtitle={`${employee.skills.length} recorded`}
          action={
            isAdmin && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSkillName("");
                  setCertNumber("");
                  setIssuedDate("");
                  setExpiryDate("");
                  setSkillError("");
                  setShowSkillForm(true);
                }}
                iconLeft={<GraduationCap className="h-4 w-4" aria-hidden />}
              >
                Add Skill
              </Button>
            )
          }
        >
          {employee.skills.length === 0 ? (
            <EmptyState icon={<GraduationCap className="h-5 w-5" aria-hidden />} title="No skills recorded" />
          ) : (
            <div className="divide-y divide-slate-50">
              {employee.skills.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-medium text-slate-800">{s.skill_name}</p>
                    <p className="text-xs text-slate-500">
                      {s.certification_number ? `${s.certification_number} · ` : ""}
                      {s.issued_date ? `Issued ${formatDate(s.issued_date)}` : ""}
                      {s.expiry_date ? ` · Expires ${formatDate(s.expiry_date)}` : ""}
                    </p>
                  </div>
                  <Badge variant={s.is_valid ? "success" : "danger"} size="sm">
                    {s.is_valid ? "Valid" : "Revoked"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "attendance" && (
        <Card noPadding title="Attendance History" subtitle="Check-ins, check-outs and daily status">
          <Table
            columns={attendanceColumns}
            data={employee.attendanceHistory}
            rowKey={(a) => a.id}
            empty={<EmptyState icon={<ClipboardList className="h-5 w-5" aria-hidden />} title="No attendance records" />}
          />
        </Card>
      )}

      {tab === "shifts" && (
        <Card noPadding title="Shift Assignments" subtitle="Scheduled shifts across dates">
          {employee.assignments.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" aria-hidden />}
              title="No shift assignments"
              description={isAdmin ? "Assign a shift to schedule this employee." : undefined}
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {employee.assignments.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-medium text-slate-800">{a.shift_name}</p>
                    <p className="text-xs text-slate-500">{a.start_time} – {a.end_time}</p>
                  </div>
                  <Badge variant="neutral" size="sm">
                    {formatDate(a.assigned_date)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={showSkillForm}
        onClose={() => setShowSkillForm(false)}
        title="Add Skill / Certification"
        description="Record a capability or certification for this employee"
      >
        <form onSubmit={handleAddSkill} className="space-y-4">
          <Field label="Skill Name" htmlFor="skill-name" required>
            <Input id="skill-name" required value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="CNC Operation" />
          </Field>
          <Field label="Certification Number" htmlFor="skill-cert">
            <Input id="skill-cert" value={certNumber} onChange={(e) => setCertNumber(e.target.value)} placeholder="CERT-2026-0001" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Issued Date" htmlFor="skill-issued">
              <Input id="skill-issued" type="date" value={issuedDate} onChange={(e) => setIssuedDate(e.target.value)} />
            </Field>
            <Field label="Expiry Date" htmlFor="skill-expiry">
              <Input id="skill-expiry" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </Field>
          </div>
          {skillError && <p className="text-sm text-red-600">{skillError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowSkillForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={skillSubmitting}>
              {skillSubmitting ? "Adding…" : "Add Skill"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showAssignForm}
        onClose={() => setShowAssignForm(false)}
        title={`Assign Shift — ${employee.full_name}`}
        description="Schedule this employee to a shift on a date"
      >
        <form onSubmit={handleAssignShift} className="space-y-4">
          <Field label="Shift" htmlFor="assign-shift" required>
            <Select id="assign-shift" required value={assignShiftId} onChange={(e) => setAssignShiftId(e.target.value)}>
              <option value="">Select shift…</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.start_time}–{s.end_time})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" htmlFor="assign-date" required>
            <Input id="assign-date" type="date" required value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
          </Field>
          {assignError && <p className="text-sm text-red-600">{assignError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowAssignForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={assignSubmitting}>
              {assignSubmitting ? "Assigning…" : "Assign"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
