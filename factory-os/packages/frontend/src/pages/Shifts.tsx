import { useEffect, useState } from "react";
import { CalendarClock, Clock, Plus, Workflow } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Table, { type Column } from "../components/ui/Table";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";

interface Shift {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  assigned_today: number;
}

export default function Shifts() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formStart, setFormStart] = useState("06:00");
  const [formEnd, setFormEnd] = useState("14:00");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchShifts() {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get("/shifts");
      setShifts(data);
    } catch {
      setError("Failed to load shifts");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchShifts();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formName.trim() || !formStart || !formEnd) {
      setFormError("Name, start time, and end time are required");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/shifts", { name: formName.trim(), startTime: formStart, endTime: formEnd });
      setShowForm(false);
      setSuccess("Shift created");
      await fetchShifts();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create shift");
    } finally {
      setSubmitting(false);
    }
  }

  const columns: Column<Shift>[] = [
    {
      header: "Name",
      accessor: (s) => (
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Workflow className="h-4 w-4" aria-hidden />
          </span>
          <span className="font-medium text-slate-800">{s.name}</span>
        </div>
      ),
    },
    {
      header: "Start",
      accessor: (s) => <span className="font-mono text-slate-600">{s.start_time}</span>,
    },
    {
      header: "End",
      accessor: (s) => <span className="font-mono text-slate-600">{s.end_time}</span>,
    },
    {
      header: "Assigned Today",
      accessor: (s) => (
        <span className="inline-flex items-center gap-1.5 text-slate-700">
          <Clock className="h-4 w-4 text-slate-400" aria-hidden />
          {s.assigned_today} {s.assigned_today === 1 ? "employee" : "employees"}
        </span>
      ),
    },
    {
      header: "Status",
      accessor: (s) => (
        <Badge variant={s.is_active ? "success" : "neutral"} dot>
          {s.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-48" />
        <Card noPadding>
          <Skeleton className="m-5 h-64 rounded-lg" />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shifts"
        subtitle="Production shifts and daily assignments"
        actions={
          isAdmin && (
            <Button
              onClick={() => {
                setFormName("");
                setFormStart("06:00");
                setFormEnd("14:00");
                setFormError("");
                setShowForm(true);
              }}
              iconLeft={<Plus className="h-4 w-4" aria-hidden />}
            >
              Create Shift
            </Button>
          )
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setError("")}>
            Dismiss
          </Button>
        </div>
      )}
      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => setSuccess("")}>
            Dismiss
          </Button>
        </div>
      )}

      <Card noPadding>
        <Table
          columns={columns}
          data={shifts}
          rowKey={(s) => s.id}
          empty={
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" aria-hidden />}
              title="No shifts yet"
              description={isAdmin ? "Create a shift to start scheduling employees." : undefined}
            />
          }
        />
      </Card>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Create Shift"
        description="Define a production shift with start and end times"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name" htmlFor="shift-name" required>
            <Input
              id="shift-name"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Morning Shift"
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start Time" htmlFor="shift-start" required>
              <Input id="shift-start" type="time" required value={formStart} onChange={(e) => setFormStart(e.target.value)} />
            </Field>
            <Field label="End Time" htmlFor="shift-end" required>
              <Input id="shift-end" type="time" required value={formEnd} onChange={(e) => setFormEnd(e.target.value)} />
            </Field>
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? "Creating…" : "Create Shift"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
