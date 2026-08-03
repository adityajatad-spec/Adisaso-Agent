import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, UserRound, Users } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDate } from "../lib/statusMaps";

interface Employee {
  id: string;
  employee_code: string | null;
  phone: string | null;
  date_of_birth: string | null;
  hire_date: string | null;
  email: string;
  full_name: string;
  role: string;
  skills_count: number;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Employees() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formHireDate, setFormHireDate] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

  async function fetchEmployees() {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get("/employees");
      setEmployees(data);
    } catch {
      setError("Failed to load employees");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchEmployees();
  }, []);

  function openCreateModal() {
    setFormFullName("");
    setFormEmail("");
    setFormCode("");
    setFormPhone("");
    setFormHireDate("");
    setFormError("");
    setShowForm(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formFullName.trim() || !formEmail.trim() || !formCode.trim()) {
      setFormError("Full name, email, and employee code are required");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/employees", {
        fullName: formFullName.trim(),
        email: formEmail.trim(),
        employeeCode: formCode.trim(),
        phone: formPhone.trim() || undefined,
        hireDate: formHireDate || undefined,
      });
      setShowForm(false);
      setSuccess("Employee created!");
      await fetchEmployees();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create employee");
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      e.full_name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      (e.employee_code ?? "").toLowerCase().includes(q)
    );
  });

  const columns: Column<Employee>[] = [
    {
      header: "Name",
      accessor: (e) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
            {initials(e.full_name)}
          </div>
          <div>
            <span className="font-medium text-slate-800">{e.full_name}</span>
            <span className="block text-xs capitalize text-slate-400">{e.role}</span>
          </div>
        </div>
      ),
    },
    {
      header: "Code",
      accessor: (e) => <span className="font-mono text-xs text-slate-500">{e.employee_code || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Email",
      accessor: (e) => <span className="text-slate-600">{e.email}</span>,
    },
    {
      header: "Phone",
      accessor: (e) => <span className="text-slate-500">{e.phone || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Hire Date",
      accessor: (e) => <span className="text-slate-500">{formatDate(e.hire_date)}</span>,
      hideOnMobile: true,
    },
    {
      header: "Skills",
      accessor: (e) => (
        <Badge variant={e.skills_count > 0 ? "success" : "neutral"} size="sm">
          {e.skills_count}
        </Badge>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Workforce directory and skills"
        actions={
          isAdmin && (
            <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Add Employee
            </Button>
          )
        }
      />

      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card noPadding>
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" aria-hidden />}
            title={employees.length === 0 ? "No employees yet" : "No employees match your search"}
            description={employees.length === 0 ? "Add an employee to build your workforce directory." : undefined}
            action={
              employees.length === 0 && isAdmin ? (
                <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Add Employee
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {employees.length > 4 && (
              <div className="border-b border-slate-100 p-4">
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employees…"
                    className="pl-9"
                    aria-label="Search employees"
                  />
                </div>
              </div>
            )}
            <Table
              columns={columns}
              data={filtered}
              rowKey={(e) => e.id}
              onRowClick={(e) => navigate(`/employees/${e.id}`)}
            />
          </>
        )}
      </Card>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Add Employee"
        description="Create an employee record in your workforce directory"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Full Name" htmlFor="emp-name" required>
            <Input id="emp-name" required value={formFullName} onChange={(e) => setFormFullName(e.target.value)} placeholder="John Doe" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" htmlFor="emp-email" required>
              <Input id="emp-email" type="email" required value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="john@demo.com" />
            </Field>
            <Field label="Employee Code" htmlFor="emp-code" required>
              <Input id="emp-code" required value={formCode} onChange={(e) => setFormCode(e.target.value)} placeholder="EMP-002" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" htmlFor="emp-phone">
              <Input id="emp-phone" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+1 555-0100" />
            </Field>
            <Field label="Hire Date" htmlFor="emp-hire">
              <Input id="emp-hire" type="date" value={formHireDate} onChange={(e) => setFormHireDate(e.target.value)} />
            </Field>
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? "Creating…" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
