import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardList, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import StatusBadge from "../components/ui/StatusBadge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Select } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDate, priorityStatus, workOrderStatus } from "../lib/statusMaps";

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

const STATUS_FILTERS = ["ALL", "DRAFT", "RELEASED", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "CANCELLED"];
const PRIORITY_FILTERS = ["ALL", "URGENT", "HIGH", "NORMAL", "LOW"];

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function WorkOrders() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const [formProcessId, setFormProcessId] = useState("");
  const [formOrderNumber, setFormOrderNumber] = useState("");
  const [formCustomerPo, setFormCustomerPo] = useState("");
  const [formPartNumber, setFormPartNumber] = useState("");
  const [formQuantity, setFormQuantity] = useState("");
  const [formPriority, setFormPriority] = useState("NORMAL");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workOrders.filter((wo) => {
      if (statusFilter !== "ALL" && wo.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && wo.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        wo.order_number.toLowerCase().includes(q) ||
        (wo.part_number ?? "").toLowerCase().includes(q) ||
        (wo.customer_po ?? "").toLowerCase().includes(q)
      );
    });
  }, [workOrders, search, statusFilter, priorityFilter]);

  const columns: Column<WorkOrder>[] = [
    {
      header: "Order #",
      accessor: (wo) => <span className="font-medium text-slate-800">{wo.order_number}</span>,
    },
    {
      header: "Part #",
      accessor: (wo) => <span className="text-slate-500">{wo.part_number || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Status",
      accessor: (wo) => <StatusBadge status={titleCase(wo.status)} map={workOrderStatus} />,
    },
    {
      header: "Quantity",
      accessor: (wo) => (
        <span className="text-slate-600">
          {wo.quantity_produced}/{wo.quantity_ordered}
        </span>
      ),
    },
    {
      header: "Priority",
      accessor: (wo) => <Badge variant={priorityStatus[wo.priority] ?? "neutral"} size="sm">{wo.priority}</Badge>,
    },
    {
      header: "Created",
      accessor: (wo) => <span className="text-slate-500">{formatDate(wo.created_at)}</span>,
      hideOnMobile: true,
    },
    {
      header: "",
      accessor: (wo) => (
        <Link
          to={`/work-orders/${wo.id}`}
          className="text-sm font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          View
        </Link>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Work Orders"
        subtitle="Production orders with routing, inspections and non-conformances"
        actions={
          isAdmin && (
            <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Create Work Order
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

      <Card noPadding className="mb-6">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by order, part or PO…"
              className="pl-9"
              aria-label="Search work orders"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-9"
                aria-label="Filter by status"
              >
                {STATUS_FILTERS.map((s) => (
                  <option key={s} value={s}>
                    {s === "ALL" ? "All statuses" : titleCase(s)}
                  </option>
                ))}
              </Select>
            </div>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
            >
              {PRIORITY_FILTERS.map((p) => (
                <option key={p} value={p}>
                  {p === "ALL" ? "All priorities" : p}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card noPadding>
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" aria-hidden />}
            title="No work orders found"
            description={
              workOrders.length === 0
                ? "Create a work order to get production running."
                : "No work orders match your current filters."
            }
            action={
              workOrders.length === 0 && isAdmin ? (
                <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Create Work Order
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table
            columns={columns}
            data={filtered}
            rowKey={(wo) => wo.id}
            onRowClick={(wo) => navigate(`/work-orders/${wo.id}`)}
          />
        )}
      </Card>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Create Work Order"
        description="Plan a production run against a process definition."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Process Definition" htmlFor="wo-process" required>
            <Select
              id="wo-process"
              required
              value={formProcessId}
              onChange={(e) => setFormProcessId(e.target.value)}
            >
              <option value="">Select a process…</option>
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Order Number" htmlFor="wo-order" required>
            <Input
              id="wo-order"
              required
              value={formOrderNumber}
              onChange={(e) => setFormOrderNumber(e.target.value)}
              placeholder="WO-001"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer PO" htmlFor="wo-po">
              <Input
                id="wo-po"
                value={formCustomerPo}
                onChange={(e) => setFormCustomerPo(e.target.value)}
                placeholder="Optional"
              />
            </Field>
            <Field label="Part Number" htmlFor="wo-part">
              <Input
                id="wo-part"
                value={formPartNumber}
                onChange={(e) => setFormPartNumber(e.target.value)}
                placeholder="Optional"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quantity Ordered" htmlFor="wo-qty">
              <Input
                id="wo-qty"
                type="number"
                min={0}
                value={formQuantity}
                onChange={(e) => setFormQuantity(e.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Priority" htmlFor="wo-priority">
              <Select
                id="wo-priority"
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </Select>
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
