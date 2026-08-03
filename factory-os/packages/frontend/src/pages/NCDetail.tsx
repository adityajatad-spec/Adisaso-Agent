import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  CircleX,
  Image,
  Plus,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import StatusBadge from "../components/ui/StatusBadge";
import EmptyState from "../components/ui/EmptyState";
import { Field, Select, Textarea, Input } from "../components/ui/Input";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";
import { actionStatus, formatDate, formatDateTime, ncStatus, severityStatus } from "../lib/statusMaps";

interface CorrectiveAction {
  id: string;
  action: string;
  assigned_to: string | null;
  due_date: string | null;
  status: string;
  completed_at: string | null;
  notes: string | null;
}

interface NC {
  id: string;
  nc_type: string;
  severity: string;
  description: string;
  image_urls: string[] | null;
  status: string;
  work_order_id: string;
  step_routing_id: string | null;
  reported_by: string;
  created_at: string;
  updated_at: string;
  corrective_actions: CorrectiveAction[];
}

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function NCDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [nc, setNc] = useState<NC | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showActionForm, setShowActionForm] = useState(false);
  const [actionText, setActionText] = useState("");
  const [actionDueDate, setActionDueDate] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const [statusUpdating, setStatusUpdating] = useState("");

  async function fetchNC() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/non-conformances/${id}`);
      setNc(data);
    } catch {
      setError("Failed to load non-conformance");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) fetchNC();
  }, [id]);

  async function handleUpdateStatus(status: string) {
    setStatusUpdating(status);
    try {
      await api.patch(`/non-conformances/${id}/status`, { status });
      await fetchNC();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to update status");
    } finally {
      setStatusUpdating("");
    }
  }

  async function handleAddAction(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");

    if (!actionText.trim()) {
      setActionError("Action description is required");
      return;
    }

    setActionSubmitting(true);
    try {
      await api.post(`/non-conformances/${id}/corrective-actions`, {
        action: actionText.trim(),
        dueDate: actionDueDate || undefined,
      });
      setShowActionForm(false);
      setActionText("");
      setActionDueDate("");
      await fetchNC();
    } catch (err: any) {
      setActionError(err?.response?.data?.error || "Failed to add action");
    } finally {
      setActionSubmitting(false);
    }
  }

  async function handleUpdateActionStatus(actionId: string, status: string) {
    try {
      await api.patch(`/non-conformances/${id}/corrective-actions/${actionId}`, { status });
      await fetchNC();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to update action");
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-72" />
        <Card>
          <SkeletonText lines={4} />
        </Card>
        <Card>
          <SkeletonText lines={4} />
        </Card>
      </div>
    );
  }

  if (error && !nc) {
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" aria-hidden />}
          title="Failed to load non-conformance"
          description={error}
          action={
            <Button variant="outline" onClick={() => navigate("/work-orders")} iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              Back to Work Orders
            </Button>
          }
        />
      </Card>
    );
  }

  if (!nc) return null;

  const isAdmin = user?.role === "admin";
  const statusFlow = [
    { value: "UNDER_REVIEW", label: "Mark Under Review", color: "warning" as const, visible: nc.status === "OPEN" },
    { value: "CORRECTIVE_ACTION_ASSIGNED", label: "Assign Corrective Action", color: "primary" as const, visible: nc.status === "UNDER_REVIEW" },
    { value: "CLOSED", label: "Close NC", color: "success" as const, visible: nc.status === "CORRECTIVE_ACTION_ASSIGNED" || nc.status === "UNDER_REVIEW" },
  ];

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <button
          onClick={() => navigate(`/work-orders/${nc.work_order_id}`)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to Work Order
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
        title="Non-Conformance"
        subtitle={
          <>
            <span className="font-medium text-slate-700">{nc.nc_type}</span>
            <span className="mx-2 text-slate-300">·</span>
            Reported {formatDate(nc.created_at)}
          </>
        }
        breadcrumb={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={titleCase(nc.status)} map={ncStatus} />
            <Badge variant={severityStatus[nc.severity] ?? "neutral"} size="sm">
              {nc.severity}
            </Badge>
          </div>
        }
      />

      <Card>
        <div className="flex items-center justify-between gap-3 pb-4">
          <h2 className="text-sm font-semibold text-slate-900">Description</h2>
          {isAdmin && nc.status !== "CLOSED" && (
            <div className="flex flex-wrap gap-2">
              {statusFlow
                .filter((s) => s.visible)
                .map((s) => (
                  <Button
                    key={s.value}
                    size="sm"
                    variant={s.color === "warning" ? "secondary" : s.color === "success" ? "primary" : "primary"}
                    className={s.color === "success" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                    loading={statusUpdating === s.value}
                    onClick={() => handleUpdateStatus(s.value)}
                  >
                    {s.label}
                  </Button>
                ))}
            </div>
          )}
        </div>
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800">{nc.description}</p>

        {nc.image_urls && nc.image_urls.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Image className="h-3.5 w-3.5" aria-hidden />
              Attached Images
            </p>
            <div className="flex flex-wrap gap-2">
              {nc.image_urls.map((url, i) => (
                <a
                  key={i}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-indigo-600 underline transition hover:bg-slate-200"
                >
                  {url}
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <UserRound className="h-4 w-4 text-slate-400" aria-hidden />
            Reported by <span className="font-medium text-slate-700">{nc.reported_by}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <CalendarClock className="h-4 w-4 text-slate-400" aria-hidden />
            Updated {formatDateTime(nc.updated_at)}
          </div>
        </div>
      </Card>

      <Card
        noPadding
        title="Corrective Actions"
        subtitle={`${nc.corrective_actions.length} assigned`}
        action={
          isAdmin && (
            <Button size="sm" variant="outline" onClick={() => setShowActionForm(true)} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Add Action
            </Button>
          )
        }
      >
        {nc.corrective_actions.length === 0 ? (
          <EmptyState
            icon={<CircleX className="h-5 w-5" aria-hidden />}
            title="No corrective actions"
            description={isAdmin ? "Assign a corrective action to resolve this non-conformance." : undefined}
          />
        ) : (
          <div className="divide-y divide-slate-50">
            {nc.corrective_actions.map((ca) => (
              <div key={ca.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800">{ca.action}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {ca.assigned_to && <span>Assigned to: {ca.assigned_to}</span>}
                    {ca.due_date && <span>Due: {formatDate(ca.due_date)}</span>}
                    {ca.completed_at && <span>Completed: {formatDate(ca.completed_at)}</span>}
                  </div>
                  {ca.notes && <p className="mt-1 text-xs text-slate-400">Notes: {ca.notes}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={titleCase(ca.status)} map={actionStatus} />
                  {isAdmin && ca.status !== "COMPLETED" && (
                    <Select
                      value={ca.status}
                      onChange={(e) => handleUpdateActionStatus(ca.id, e.target.value)}
                      className="w-36 py-1 text-xs"
                      aria-label="Update action status"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </Select>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={showActionForm}
        onClose={() => setShowActionForm(false)}
        title="Add Corrective Action"
        description="Define an action to resolve this non-conformance"
      >
        <form onSubmit={handleAddAction} className="space-y-4">
          <Field label="Action" htmlFor="ca-action" required>
            <Textarea
              id="ca-action"
              required
              rows={3}
              value={actionText}
              onChange={(e) => setActionText(e.target.value)}
              placeholder="Describe the corrective action…"
            />
          </Field>
          <Field label="Due Date" htmlFor="ca-due">
            <Input id="ca-due" type="date" value={actionDueDate} onChange={(e) => setActionDueDate(e.target.value)} />
          </Field>
          {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowActionForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={actionSubmitting}>
              {actionSubmitting ? "Adding…" : "Add Action"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
