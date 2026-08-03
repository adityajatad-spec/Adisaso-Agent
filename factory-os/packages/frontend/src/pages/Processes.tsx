import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ListChecks, Plus, RefreshCw, Trash2, Workflow } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";

interface ProcessStep {
  sequenceNumber: number;
  name: string;
}

interface Process {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export default function Processes() {
  const { user } = useAuth();
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formSteps, setFormSteps] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

  async function fetchProcesses() {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const { data } = await api.get("/processes");
      setProcesses(data);
    } catch {
      setError("Failed to load processes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProcesses();
  }, []);

  async function handleDeleteProcess(id: string) {
    if (!window.confirm("Delete this process? This cannot be undone.")) return;
    try {
      await api.delete(`/processes/${id}`);
      setProcesses((prev) => prev.filter((p) => p.id !== id));
      setSuccess("Process deleted.");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete process");
    }
  }

  function parseSteps(raw: string): ProcessStep[] | null {
    if (!raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      for (const item of parsed) {
        if (
          typeof item !== "object" ||
          item === null ||
          typeof item.sequenceNumber !== "number" ||
          typeof item.name !== "string" ||
          !item.name.trim()
        ) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Name is required");
      return;
    }

    const parsedSteps = parseSteps(formSteps);
    if (parsedSteps === null) {
      setFormError('Steps must be a valid JSON array. Example: [{"sequenceNumber":1,"name":"Step 1"}]');
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/processes", {
        name: formName.trim(),
        description: formDesc.trim() || undefined,
        steps: parsedSteps,
      });
      setShowForm(false);
      setFormName("");
      setFormDesc("");
      setFormSteps("");
      setSuccess("Process created successfully!");
      await fetchProcesses();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create process");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Processes"
        subtitle="Manufacturing routing templates and their steps"
        actions={
          isAdmin && (
            <Button onClick={() => setShowForm(true)} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Create Process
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
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchProcesses}
            className="ml-auto text-red-600"
            iconLeft={<RefreshCw className="h-3.5 w-3.5" aria-hidden />}
          >
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : processes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Workflow className="h-5 w-5" aria-hidden />}
            title="No processes defined yet"
            description="Create a process to start building your manufacturing routing templates."
            action={
              isAdmin ? (
                <Button onClick={() => setShowForm(true)} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Create Process
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {processes.map((p) => (
            <Card key={p.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Workflow className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">{p.name}</h3>
                    {p.description && (
                      <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{p.description}</p>
                    )}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => handleDeleteProcess(p.id)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                    aria-label={`Delete ${p.name}`}
                    title="Delete process"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <Badge variant={p.is_active ? "success" : "neutral"} size="sm">
                  {p.is_active ? "Active" : "Inactive"}
                </Badge>
                <Link
                  to={`/processes/${p.id}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
                >
                  <ListChecks className="h-4 w-4" aria-hidden />
                  Details
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Create Process"
        description="Define a routing template with an optional ordered list of steps."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name" htmlFor="process-name" required>
            <Input
              id="process-name"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="CNC Machining"
            />
          </Field>
          <Field label="Description" htmlFor="process-desc">
            <Textarea
              id="process-desc"
              rows={2}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Optional description"
            />
          </Field>
          <Field
            label="Steps"
            help="Optional JSON array with sequenceNumber and name"
            htmlFor="process-steps"
          >
            <Textarea
              id="process-steps"
              rows={4}
              value={formSteps}
              onChange={(e) => setFormSteps(e.target.value)}
              className="font-mono text-xs"
              placeholder='[{"sequenceNumber":1,"name":"Material Issue"},{"sequenceNumber":2,"name":"CNC Milling"}]'
            />
          </Field>
          {formError && <p className="whitespace-pre text-sm text-red-600">{formError}</p>}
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
