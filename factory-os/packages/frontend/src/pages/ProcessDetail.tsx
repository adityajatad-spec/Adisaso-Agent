import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, CircleSlash2, Hash, Info, Trash2, Workflow } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";

interface Step {
  id: string;
  sequence_number: number;
  name: string;
  description: string | null;
  is_optional: boolean;
  configuration: Record<string, unknown>;
}

interface Process {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  steps: Step[];
}

export default function ProcessDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [process, setProcess] = useState<Process | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function fetchProcess() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/processes/${id}`);
      setProcess(data);
    } catch {
      setError("Failed to load process");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) fetchProcess();
  }, [id]);

  async function handleDelete() {
    if (!window.confirm("Delete this process? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api.delete(`/processes/${id}`);
      navigate("/processes", { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete process");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <Card>
          <SkeletonText lines={5} />
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <EmptyState
          icon={<CircleSlash2 className="h-5 w-5" aria-hidden />}
          title="Failed to load process"
          description={error}
          action={
            <Button variant="outline" onClick={() => navigate("/processes")} iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              Back to Processes
            </Button>
          }
        />
      </Card>
    );
  }

  if (!process) return null;

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <Link
          to="/processes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Processes
        </Link>
      </div>

      <PageHeader
        title={process.name}
        subtitle={process.description || undefined}
        actions={
          user?.role === "admin" && (
            <Button variant="danger" onClick={handleDelete} loading={deleting} iconLeft={<Trash2 className="h-4 w-4" aria-hidden />}>
              {deleting ? "Deleting…" : "Delete Process"}
            </Button>
          )
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <Badge variant={process.is_active ? "success" : "neutral"} dot>
              {process.is_active ? "Active" : "Inactive"}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Workflow className="h-4 w-4 text-slate-400" aria-hidden />
            {process.steps.length} step{process.steps.length !== 1 ? "s" : ""}
          </div>
        </div>
      </Card>

      <Card
        noPadding
        title={`Steps (${process.steps.length})`}
        subtitle="Ordered routing steps for this process"
      >
        {process.steps.length === 0 ? (
          <EmptyState
            icon={<Workflow className="h-5 w-5" aria-hidden />}
            title="No steps defined"
            description="This process doesn't have any routing steps yet."
          />
        ) : (
          <ol className="p-2 sm:p-3">
            {process.steps.map((step, index) => (
              <li key={step.id} className="relative flex gap-4 px-3 py-4">
                {index < process.steps.length - 1 && (
                  <span className="absolute left-8 top-14 h-[calc(100%-28px)] w-px bg-slate-200" aria-hidden />
                )}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-indigo-200 bg-indigo-50 text-sm font-bold text-indigo-600">
                  {step.sequence_number}
                </div>
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{step.name}</h3>
                    {step.is_optional && (
                      <Badge variant="neutral" size="sm">
                        Optional
                      </Badge>
                    )}
                  </div>
                  {step.description && (
                    <p className="mt-0.5 text-sm text-slate-500">{step.description}</p>
                  )}
                  {step.configuration && Object.keys(step.configuration).length > 0 && (
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
                      {JSON.stringify(step.configuration, null, 2)}
                    </pre>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-indigo-600" aria-hidden />
            <h3 className="text-sm font-semibold text-slate-900">Process ID</h3>
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500">{process.id}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-indigo-600" aria-hidden />
            <h3 className="text-sm font-semibold text-slate-900">Active</h3>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {process.is_active ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600">
                <BadgeCheck className="h-4 w-4" aria-hidden />
                In use for new work orders
              </span>
            ) : (
              "Disabled"
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
