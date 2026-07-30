import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Process {
  id: string;
  name: string;
}

interface WorkOrder {
  id: string;
  order_number: string;
  part_number: string | null;
  status: string;
  quantity_ordered: number;
  quantity_produced: number;
  priority: string;
  created_at: string;
  customer_po: string | null;
}

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  RELEASED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
  ON_HOLD: "bg-orange-100 text-orange-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export default function WorkOrders() {
  const { user } = useAuth();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [formProcessId, setFormProcessId] = useState("");
  const [formOrderNumber, setFormOrderNumber] = useState("");
  const [formCustomerPo, setFormCustomerPo] = useState("");
  const [formPartNumber, setFormPartNumber] = useState("");
  const [formQuantity, setFormQuantity] = useState("");
  const [formPriority, setFormPriority] = useState("NORMAL");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchWorkOrders() {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const { data } = await api.get("/work-orders");
      setWorkOrders(data);
    } catch {
      setError("Failed to load work orders");
    } finally {
      setLoading(false);
    }
  }

  async function fetchProcesses() {
    try {
      const { data } = await api.get("/processes");
      setProcesses(data);
    } catch {
      // non-critical
    }
  }

  useEffect(() => {
    fetchWorkOrders();
  }, []);

  function openCreateModal() {
    fetchProcesses();
    setFormProcessId("");
    setFormOrderNumber("");
    setFormCustomerPo("");
    setFormPartNumber("");
    setFormQuantity("");
    setFormPriority("NORMAL");
    setFormError("");
    setShowForm(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formProcessId) {
      setFormError("Please select a process definition");
      return;
    }
    if (!formOrderNumber.trim()) {
      setFormError("Order number is required");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/work-orders", {
        processDefinitionId: formProcessId,
        orderNumber: formOrderNumber.trim(),
        customerPo: formCustomerPo.trim() || undefined,
        partNumber: formPartNumber.trim() || undefined,
        quantityOrdered: formQuantity ? parseInt(formQuantity, 10) : 0,
        priority: formPriority,
      });
      setShowForm(false);
      setSuccess("Work order created!");
      await fetchWorkOrders();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create work order");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Work Orders</h1>
        {user?.role === "admin" && (
          <button
            onClick={openCreateModal}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            + Create Work Order
          </button>
        )}
      </div>

      {success && (
        <div className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-3 rounded-md bg-red-50 px-4 py-3">
          <span className="text-sm text-red-700">{error}</span>
          <button
            onClick={fetchWorkOrders}
            className="ml-auto rounded bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500">Loading work orders…</p>
      ) : workOrders.length === 0 ? (
        <p className="text-gray-500">
          No work orders yet. Create one to get started.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500">
                <th className="px-4 py-3 font-medium">Order #</th>
                <th className="px-4 py-3 font-medium">Part #</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Quantity</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {workOrders.map((wo) => (
                <tr key={wo.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {wo.order_number}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {wo.part_number || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        statusColors[wo.status] || "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {wo.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {wo.quantity_produced}/{wo.quantity_ordered}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-medium ${
                        wo.priority === "URGENT"
                          ? "text-red-600"
                          : wo.priority === "HIGH"
                            ? "text-orange-600"
                            : wo.priority === "LOW"
                              ? "text-gray-400"
                              : "text-gray-600"
                      }`}
                    >
                      {wo.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(wo.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/work-orders/${wo.id}`}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Create Work Order</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Process Definition
                </label>
                <select
                  required
                  value={formProcessId}
                  onChange={(e) => setFormProcessId(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select a process…</option>
                  {processes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Order Number
                </label>
                <input
                  type="text"
                  required
                  value={formOrderNumber}
                  onChange={(e) => setFormOrderNumber(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="WO-001"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Customer PO
                  </label>
                  <input
                    type="text"
                    value={formCustomerPo}
                    onChange={(e) => setFormCustomerPo(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Part Number
                  </label>
                  <input
                    type="text"
                    value={formPartNumber}
                    onChange={(e) => setFormPartNumber(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Quantity Ordered
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Priority
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="LOW">LOW</option>
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? "Creating…" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
