import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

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

const ncStatusColors: Record<string, string> = {
  OPEN: "bg-red-100 text-red-700",
  UNDER_REVIEW: "bg-yellow-100 text-yellow-700",
  CORRECTIVE_ACTION_ASSIGNED: "bg-blue-100 text-blue-700",
  CLOSED: "bg-green-100 text-green-700",
};

const severityColors: Record<string, string> = {
  Critical: "bg-red-100 text-red-700",
  Major: "bg-orange-100 text-orange-700",
  Minor: "bg-yellow-100 text-yellow-700",
};

const actionStatusColors: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
};

export default function NCDetail() {
  const { id } = useParams<{ id: string }>();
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
    return <p className="text-gray-500">Loading non-conformance…</p>;
  }

  if (error && !nc) {
    return (
      <div>
        <p className="mb-4 text-red-600">{error}</p>
        <button
          onClick={() => navigate("/work-orders")}
          className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300"
        >
          ← Back to Work Orders
        </button>
      </div>
    );
  }

  if (!nc) return null;

  const isAdmin = user?.role === "admin";

  return (
    <div>
      <button
        onClick={() => navigate(`/work-orders/${nc.work_order_id}`)}
        className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
      >
        ← Back to Work Order
      </button>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError("")} className="ml-3 font-medium underline">Dismiss</button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Non-Conformance</h1>
            <p className="mt-1 text-sm text-gray-500">
              {nc.nc_type} · Reported {new Date(nc.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ncStatusColors[nc.status] || "bg-gray-100 text-gray-700"}`}>
              {nc.status.replace(/_/g, " ")}
            </span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${severityColors[nc.severity] || "bg-gray-100 text-gray-700"}`}>
              {nc.severity}
            </span>
          </div>
        </div>

        <div className="mt-4 rounded-md bg-gray-50 p-4">
          <p className="text-sm text-gray-800">{nc.description}</p>
        </div>

        {nc.image_urls && nc.image_urls.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 text-xs font-medium text-gray-500">Attached Images:</p>
            <div className="flex flex-wrap gap-2">
              {nc.image_urls.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                  className="text-xs text-indigo-600 underline hover:text-indigo-800">
                  {url}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Status actions */}
        {isAdmin && nc.status !== "CLOSED" && (
          <div className="mt-4 flex flex-wrap gap-2">
            {nc.status === "OPEN" && (
              <button onClick={() => handleUpdateStatus("UNDER_REVIEW")}
                disabled={statusUpdating === "UNDER_REVIEW"}
                className="rounded-md bg-yellow-500 px-3 py-1 text-xs font-medium text-white hover:bg-yellow-600 disabled:opacity-50">
                Mark Under Review
              </button>
            )}
            {nc.status === "UNDER_REVIEW" && (
              <button onClick={() => handleUpdateStatus("CORRECTIVE_ACTION_ASSIGNED")}
                disabled={statusUpdating === "CORRECTIVE_ACTION_ASSIGNED"}
                className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                Assign Corrective Action
              </button>
            )}
            {(nc.status === "CORRECTIVE_ACTION_ASSIGNED" || nc.status === "UNDER_REVIEW") && (
              <button onClick={() => handleUpdateStatus("CLOSED")}
                disabled={statusUpdating === "CLOSED"}
                className="rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
                Close NC
              </button>
            )}
          </div>
        )}
      </div>

      {/* Corrective Actions */}
      <div className="rounded-lg bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Corrective Actions ({nc.corrective_actions.length})
          </h2>
          {isAdmin && (
            <button onClick={() => setShowActionForm(true)}
              className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700">
              + Add Action
            </button>
          )}
        </div>

        {nc.corrective_actions.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No corrective actions assigned yet.
          </div>
        )}

        {nc.corrective_actions.map((ca) => (
          <div key={ca.id} className="border-b border-gray-50 px-6 py-4 last:border-0">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-800">{ca.action}</p>
                <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                  {ca.assigned_to && <span>Assigned to: {ca.assigned_to}</span>}
                  {ca.due_date && <span>Due: {ca.due_date}</span>}
                  {ca.completed_at && <span>Completed: {new Date(ca.completed_at).toLocaleDateString()}</span>}
                </div>
                {ca.notes && <p className="mt-1 text-xs text-gray-400">Notes: {ca.notes}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${actionStatusColors[ca.status] || "bg-gray-100 text-gray-700"}`}>
                  {ca.status.replace(/_/g, " ")}
                </span>
                {isAdmin && ca.status !== "COMPLETED" && (
                  <select
                    value={ca.status}
                    onChange={(e) => handleUpdateActionStatus(ca.id, e.target.value)}
                    className="rounded border border-gray-300 px-2 py-1 text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Corrective Action Modal */}
      {showActionForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Add Corrective Action</h2>
            <form onSubmit={handleAddAction} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Action</label>
                <textarea required rows={3} value={actionText}
                  onChange={(e) => setActionText(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Describe the corrective action…" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Due Date</label>
                <input type="date" value={actionDueDate} onChange={(e) => setActionDueDate(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" />
              </div>
              {actionError && <p className="text-sm text-red-600">{actionError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowActionForm(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={actionSubmitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  {actionSubmitting ? "Adding…" : "Add Action"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
