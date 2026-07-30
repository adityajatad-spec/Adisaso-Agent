import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface RoutingStep {
  id: string;
  step_id: string;
  sequence_number: number;
  step_name: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  operator_id: string | null;
  notes: string | null;
}

interface WorkOrder {
  id: string;
  order_number: string;
  part_number: string | null;
  customer_po: string | null;
  status: string;
  quantity_ordered: number;
  quantity_produced: number;
  priority: string;
  created_at: string;
  routing: RoutingStep[];
}

interface TemplateCheck {
  checkName: string;
  type: "numeric" | "boolean" | "pass_fail" | "visual";
  specMin: number | null;
  specMax: number | null;
  unit: string | null;
  required: boolean;
}

interface InspectionTemplate {
  id: string;
  name: string;
  checks: TemplateCheck[];
}

interface InspectionResult {
  id: string;
  overall_result: string;
  result: { checkName: string; value: unknown; passed: boolean; notes?: string }[];
  template_name: string | null;
  created_at: string;
  notes: string | null;
}

interface NCItem {
  id: string;
  nc_type: string;
  severity: string;
  description: string;
  status: string;
  created_at: string;
  reported_by_name: string;
}

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  RELEASED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
  ON_HOLD: "bg-orange-100 text-orange-700",
  CANCELLED: "bg-red-100 text-red-700",
};

const stepBadge: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
  SKIPPED: "bg-gray-100 text-gray-400",
};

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

const priorityColors: Record<string, string> = {
  URGENT: "text-red-600",
  HIGH: "text-orange-600",
  NORMAL: "text-gray-600",
  LOW: "text-gray-400",
};

export default function WorkOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [wo, setWo] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [prodStepId, setProdStepId] = useState("");
  const [prodGood, setProdGood] = useState("");
  const [prodReject, setProdReject] = useState("");
  const [prodNotes, setProdNotes] = useState("");
  const [prodError, setProdError] = useState("");

  const [inspections, setInspections] = useState<InspectionResult[]>([]);
  const [showInspections, setShowInspections] = useState(false);

  const [inspRoutingId, setInspRoutingId] = useState("");
  const [inspTemplate, setInspTemplate] = useState<InspectionTemplate | null>(null);
  const [inspValues, setInspValues] = useState<Record<string, unknown>>({});
  const [inspNotes, setInspNotes] = useState("");
  const [inspError, setInspError] = useState("");
  const [inspSubmitting, setInspSubmitting] = useState(false);

  interface MaterialTraceItem {
    id: string;
    lot_number: string;
    material_name: string;
    quantity: number;
    unit: string | null;
    issued_by_name: string;
    issued_date: string;
  }

  interface MaterialLot {
    id: string;
    lot_number: string;
    material_name?: string;
    quantity_remaining: number;
  }

  const [ncs, setNcs] = useState<NCItem[]>([]);

  const [traceability, setTraceability] = useState<MaterialTraceItem[]>([]);

  const [availableLots, setAvailableLots] = useState<MaterialLot[]>([]);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueLotId, setIssueLotId] = useState("");
  const [issueQty, setIssueQty] = useState("");
  const [issueNotes, setIssueNotes] = useState("");
  const [issueError, setIssueError] = useState("");
  const [issueSubmitting, setIssueSubmitting] = useState(false);

  const [showNCForm, setShowNCForm] = useState(false);
  const [ncType, setNcType] = useState("Dimensional");
  const [ncSeverity, setNcSeverity] = useState("Major");
  const [ncDesc, setNcDesc] = useState("");
  const [ncImageUrls, setNcImageUrls] = useState("");
  const [ncError, setNcError] = useState("");
  const [ncSubmitting, setNcSubmitting] = useState(false);

  async function fetchWO() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/work-orders/${id}`);
      setWo(data);
    } catch {
      setError("Failed to load work order");
    } finally {
      setLoading(false);
    }
  }

  async function fetchInspections() {
    try {
      const { data } = await api.get(`/inspections/results/${id}`);
      setInspections(data);
    } catch {
      // non-critical
    }
  }

  async function fetchNCs() {
    try {
      const { data } = await api.get(`/non-conformances/work-order/${id}`);
      setNcs(data);
    } catch {
      // non-critical
    }
  }

  async function fetchTraceability() {
    try {
      const { data } = await api.get(`/materials/traceability/${id}`);
      setTraceability(data);
    } catch {
      // non-critical
    }
  }

  async function fetchAvailableLots() {
    try {
      const [lotsRes, matsRes] = await Promise.all([
        api.get("/materials/lots"),
        api.get("/materials"),
      ]);
      const matsMap = new Map(matsRes.data.map((m: any) => [m.id, m.name]));
      setAvailableLots(
        lotsRes.data
          .filter((l: any) => Number(l.quantity_remaining) > 0)
          .map((l: any) => ({ ...l, material_name: matsMap.get(l.material_id) || "Unknown" })),
      );
    } catch {
      // non-critical
    }
  }

  useEffect(() => {
    if (id) {
      fetchWO();
      fetchInspections();
      fetchNCs();
      fetchTraceability();
    }
  }, [id]);

  async function handleRelease() {
    try {
      await api.patch(`/work-orders/${id}/status`, { status: "RELEASED" });
      await fetchWO();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to release work order");
    }
  }

  async function handleStartStep(stepRoutingId: string) {
    try {
      await api.post(`/work-orders/${id}/steps/${stepRoutingId}/start`);
      await fetchWO();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to start step");
    }
  }

  async function handleCompleteStep(stepRoutingId: string) {
    try {
      await api.post(`/work-orders/${id}/steps/${stepRoutingId}/complete`);
      await fetchWO();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to complete step");
    }
  }

  function openProdForm(stepRoutingId: string) {
    setProdStepId(stepRoutingId);
    setProdGood("");
    setProdReject("0");
    setProdNotes("");
    setProdError("");
  }

  async function handleLogProduction(e: React.FormEvent) {
    e.preventDefault();
    setProdError("");

    const goodQty = parseInt(prodGood, 10);
    if (isNaN(goodQty) || goodQty < 1) {
      setProdError("Good quantity must be at least 1");
      return;
    }

    try {
      await api.post(`/work-orders/${id}/steps/${prodStepId}/production-log`, {
        goodQuantity: goodQty,
        rejectQuantity: prodReject ? parseInt(prodReject, 10) : 0,
        notes: prodNotes.trim() || undefined,
      });
      setProdStepId("");
      await fetchWO();
    } catch (err: any) {
      setProdError(err?.response?.data?.error || "Failed to log production");
    }
  }

  function resetInspectionModal() {
    setInspRoutingId("");
    setInspTemplate(null);
    setInspValues({});
    setInspNotes("");
    setInspError("");
    setInspSubmitting(false);
  }

  async function openInspectionModal(routingId: string, processStepId: string) {
    resetInspectionModal();
    setInspRoutingId(routingId);
    try {
      const { data } = await api.get(`/inspections/templates/${processStepId}`);
      if (data.length > 0) {
        setInspTemplate(data[0]);
        const initial: Record<string, unknown> = {};
        for (const check of data[0].checks) {
          if (check.type === "numeric") initial[check.checkName] = "";
          else if (check.type === "boolean") initial[check.checkName] = false;
          else initial[check.checkName] = "pass";
        }
        setInspValues(initial);
      } else {
        setInspError("No inspection template found for this step");
      }
    } catch {
      setInspError("Failed to load inspection template");
    }
  }

  async function handleLogInspection(e: React.FormEvent) {
    e.preventDefault();
    setInspError("");
    if (!inspTemplate) return;

    const result: { checkName: string; value: unknown; passed: boolean; notes?: string }[] = [];
    let allPassed = true;

    for (const check of inspTemplate.checks) {
      const value = inspValues[check.checkName];
      let passed = true;

      if (check.type === "numeric") {
        const num = Number(value);
        if (isNaN(num)) {
          setInspError(`"${check.checkName}" must be a number`);
          return;
        }
        if (check.specMin !== null && num < check.specMin) passed = false;
        if (check.specMax !== null && num > check.specMax) passed = false;
      } else if (check.type === "boolean") {
        passed = value === true || value === "true";
      } else if (check.type === "pass_fail") {
        passed = value === "pass";
      }

      if (!passed) allPassed = false;
      result.push({ checkName: check.checkName, value, passed });
    }

    setInspSubmitting(true);

    const body = {
      workOrderId: id,
      stepRoutingId: inspRoutingId,
      templateId: inspTemplate.id,
      inspectorId: user?.id,
      result,
      overallResult: allPassed ? "PASS" : "FAIL",
      notes: inspNotes.trim() || undefined,
    };
    console.log("[inspection] POST /inspections/results body:", JSON.stringify(body, null, 2));

    try {
      await api.post("/inspections/results", body);
      resetInspectionModal();
      await fetchWO();
      await fetchInspections();
    } catch (err: any) {
      setInspError(err?.response?.data?.error || "Failed to log inspection");
    } finally {
      setInspSubmitting(false);
    }
  }

  function handleReportNC(e: React.FormEvent) {
    e.preventDefault();
    setNcError("");

    if (!ncDesc.trim()) {
      setNcError("Description is required");
      return;
    }

    setNcSubmitting(true);
    api
      .post("/non-conformances", {
        workOrderId: id,
        ncType,
        severity: ncSeverity,
        description: ncDesc.trim(),
        imageUrls: ncImageUrls.trim()
          ? ncImageUrls.split("\n").map((u) => u.trim()).filter(Boolean)
          : [],
      })
      .then(() => {
        setShowNCForm(false);
        setNcDesc("");
        setNcImageUrls("");
        fetchNCs();
      })
      .catch((err: any) => {
        setNcError(err?.response?.data?.error || "Failed to report NC");
      })
      .finally(() => setNcSubmitting(false));
  }

  function openIssueModal() {
    fetchAvailableLots();
    setIssueLotId("");
    setIssueQty("");
    setIssueNotes("");
    setIssueError("");
    setShowIssueForm(true);
  }

  async function handleIssueMaterial(e: React.FormEvent) {
    e.preventDefault();
    setIssueError("");

    if (!issueLotId) {
      setIssueError("Please select a lot");
      return;
    }
    if (!issueQty || Number(issueQty) <= 0) {
      setIssueError("Quantity must be greater than 0");
      return;
    }

    setIssueSubmitting(true);
    try {
      await api.post("/materials/issues", {
        lotId: issueLotId,
        workOrderId: id,
        issuedBy: user?.id,
        quantity: Number(issueQty),
        notes: issueNotes.trim() || undefined,
      });
      setShowIssueForm(false);
      await fetchTraceability();
    } catch (err: any) {
      setIssueError(err?.response?.data?.error || "Failed to issue material");
    } finally {
      setIssueSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-gray-500">Loading work order…</p>;
  }

  if (error && !wo) {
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

  if (!wo) return null;

  const canRelease = wo.status === "DRAFT" && user?.role === "admin";
  const canStartStep = ["RELEASED", "IN_PROGRESS"].includes(wo.status);
  const canAct = user && ["admin", "operator"].includes(user.role) && canStartStep;
  const progressPct =
    wo.quantity_ordered > 0
      ? Math.min(100, Math.round((wo.quantity_produced / wo.quantity_ordered) * 100))
      : 0;

  return (
    <div>
      <button
        onClick={() => navigate("/work-orders")}
        className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
      >
        ← Back to Work Orders
      </button>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError("")} className="ml-3 font-medium underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{wo.order_number}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {wo.part_number && `${wo.part_number} · `}
              {wo.customer_po && `PO: ${wo.customer_po} · `}
              Created {new Date(wo.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                statusColors[wo.status] || "bg-gray-100 text-gray-700"
              }`}
            >
              {wo.status.replace(/_/g, " ")}
            </span>
            <span className={`text-xs font-semibold ${priorityColors[wo.priority] || "text-gray-600"}`}>
              {wo.priority}
            </span>
            {canRelease && (
              <button
                onClick={handleRelease}
                className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Release
              </button>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">
              Production Progress: {wo.quantity_produced} / {wo.quantity_ordered}
            </span>
            <span className="text-gray-500">{progressPct}%</span>
          </div>
          <div className="mt-1 h-2.5 w-full rounded-full bg-gray-200">
            <div
              className="h-2.5 rounded-full bg-indigo-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {user && ["admin", "operator"].includes(user.role) && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                setNcType("Dimensional");
                setNcSeverity("Major");
                setNcDesc("");
                setNcImageUrls("");
                setNcError("");
                setShowNCForm(true);
              }}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Report Non-Conformance
            </button>
          </div>
        )}
      </div>

      {/* Routing Steps */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">Routing Steps</h2>
        </div>
        {wo.routing.map((step) => {
          const isInProgress = step.status === "IN_PROGRESS";
          const isPending = step.status === "PENDING";

          return (
            <div key={step.id} className="border-b border-gray-50 px-6 py-4 last:border-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">{step.sequence_number}.</span>
                    <span className="font-medium text-gray-800">{step.step_name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        stepBadge[step.status] || "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {step.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  {step.started_at && (
                    <p className="mt-0.5 text-xs text-gray-400">
                      Started: {new Date(step.started_at).toLocaleString()}
                      {step.completed_at && ` · Completed: ${new Date(step.completed_at).toLocaleString()}`}
                    </p>
                  )}
                  {step.notes && (
                    <p className="mt-0.5 text-xs text-gray-500">Notes: {step.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isPending && canAct && (
                    <button
                      onClick={() => handleStartStep(step.id)}
                      className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Start
                    </button>
                  )}
                  {isInProgress && (
                    <>
                      <button
                        onClick={() => handleCompleteStep(step.id)}
                        className="rounded-md bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700"
                      >
                        Complete
                      </button>
                      <button
                        onClick={() => openProdForm(step.id)}
                        className="rounded-md border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Log Production
                      </button>
                      <button
                        onClick={() => openInspectionModal(step.id, step.step_id)}
                        className="rounded-md border border-indigo-300 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                      >
                        Log Inspection
                      </button>
                    </>
                  )}
                  {step.status === "COMPLETED" && (
                    <button
                      onClick={() => openInspectionModal(step.id, step.step_id)}
                      className="rounded-md border border-indigo-300 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                    >
                      Log Inspection
                    </button>
                  )}
                </div>
              </div>

              {prodStepId === step.id && (
                <form onSubmit={handleLogProduction} className="mt-3 rounded-md border border-gray-200 bg-gray-50 p-4">
                  <h4 className="mb-2 text-sm font-semibold text-gray-700">Log Production — {step.step_name}</h4>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Good Qty</label>
                      <input type="number" required min={1} value={prodGood}
                        onChange={(e) => setProdGood(e.target.value)}
                        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="0" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Reject Qty</label>
                      <input type="number" min={0} value={prodReject}
                        onChange={(e) => setProdReject(e.target.value)}
                        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="0" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Notes</label>
                      <input type="text" value={prodNotes} onChange={(e) => setProdNotes(e.target.value)}
                        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Optional" />
                    </div>
                  </div>
                  {prodError && <p className="mt-2 text-xs text-red-600">{prodError}</p>}
                  <div className="mt-3 flex justify-end gap-2">
                    <button type="button" onClick={() => setProdStepId("")}
                      className="rounded-md border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                    <button type="submit"
                      className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700">Log</button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>

      {/* Inspections Section */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <button
          onClick={() => setShowInspections(!showInspections)}
          className="flex w-full items-center justify-between border-b border-gray-200 px-6 py-4 text-left"
        >
          <h2 className="text-lg font-semibold text-gray-800">
            Inspections ({inspections.length})
          </h2>
          <span className="text-gray-400">{showInspections ? "▲" : "▼"}</span>
        </button>

        {showInspections && inspections.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No inspections logged yet.
          </div>
        )}

        {showInspections &&
          inspections.map((ins) => (
            <div key={ins.id} className="border-b border-gray-50 px-6 py-4 last:border-0">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-800">
                  {ins.template_name || "Inspection"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    ins.overall_result === "PASS"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {ins.overall_result}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-400">
                {new Date(ins.created_at).toLocaleString()}
              </p>
              {ins.result.map((r, i) => (
                <div key={i} className="mt-1 flex items-center gap-2 text-xs">
                  <span className="text-gray-500">{r.checkName}:</span>
                  <span className="font-medium text-gray-700">
                    {String(r.value)}
                  </span>
                  <span className={r.passed ? "text-green-600" : "text-red-600"}>
                    {r.passed ? "✓" : "✗"}
                  </span>
                </div>
              ))}
              {ins.notes && (
                <p className="mt-1 text-xs text-gray-400">Notes: {ins.notes}</p>
              )}
            </div>
          ))}
      </div>

      {/* Materials Section */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Materials Issued ({traceability.length})
          </h2>
          {user?.role === "admin" && (
            <button
              onClick={openIssueModal}
              className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Issue Material
            </button>
          )}
        </div>
        {traceability.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No materials issued yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-4 py-3 font-medium">Lot Number</th>
                  <th className="px-4 py-3 font-medium">Material</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="px-4 py-3 font-medium">Issued By</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {traceability.map((t) => (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{t.lot_number}</td>
                    <td className="px-4 py-3 text-gray-600">{t.material_name}</td>
                    <td className="px-4 py-3 text-gray-800">{t.quantity} {t.unit || ""}</td>
                    <td className="px-4 py-3 text-gray-600">{t.issued_by_name}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(t.issued_date).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Non-Conformances Section */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Non-Conformances ({ncs.length})
          </h2>
          {canAct && (
            <button
              onClick={() => {
                setNcType("Dimensional");
                setNcSeverity("Major");
                setNcDesc("");
                setNcImageUrls("");
                setNcError("");
                setShowNCForm(true);
              }}
              className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
            >
              Report NC
            </button>
          )}
        </div>

        {ncs.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No non-conformances reported.
          </div>
        )}

        {ncs.map((nc) => (
          <div key={nc.id} className="flex items-center justify-between border-b border-gray-50 px-6 py-4 last:border-0">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${severityColors[nc.severity] || "bg-gray-100 text-gray-700"}`}>
                  {nc.severity}
                </span>
                <span className="text-xs text-gray-500">{nc.nc_type}</span>
              </div>
              <p className="mt-1 text-sm text-gray-800">{nc.description}</p>
              <p className="mt-0.5 text-xs text-gray-400">
                {nc.reported_by_name} · {new Date(nc.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ncStatusColors[nc.status] || "bg-gray-100 text-gray-700"}`}>
                {nc.status.replace(/_/g, " ")}
              </span>
              <Link
                to={`/non-conformances/${nc.id}`}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                View
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Inspection Modal */}
      {inspTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">
              Log Inspection — {inspTemplate.name}
            </h2>
            <form onSubmit={handleLogInspection} className="space-y-4">
              {inspTemplate.checks.map((check) => (
                <div key={check.checkName}>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    {check.checkName}
                    {check.unit && <span className="text-gray-400"> ({check.unit})</span>}
                    {check.specMin !== null && check.specMax !== null && (
                      <span className="ml-1 text-xs text-gray-400">
                        [{check.specMin} – {check.specMax}]
                      </span>
                    )}
                  </label>
                  {check.type === "numeric" && (
                    <input
                      type="number"
                      step="any"
                      required={check.required}
                      value={inspValues[check.checkName] as string}
                      onChange={(e) =>
                        setInspValues((v) => ({ ...v, [check.checkName]: e.target.value }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                      placeholder={`${check.specMin ?? "—"} – ${check.specMax ?? "—"}`}
                    />
                  )}
                  {check.type === "pass_fail" && (
                    <div className="flex gap-4">
                      {["pass", "fail"].map((opt) => (
                        <label key={opt} className="flex items-center gap-1.5 text-sm">
                          <input
                            type="radio"
                            name={check.checkName}
                            value={opt}
                            checked={inspValues[check.checkName] === opt}
                            onChange={() =>
                              setInspValues((v) => ({ ...v, [check.checkName]: opt }))
                            }
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          {opt === "pass" ? "Pass" : "Fail"}
                        </label>
                      ))}
                    </div>
                  )}
                  {check.type === "boolean" && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!!inspValues[check.checkName]}
                        onChange={(e) =>
                          setInspValues((v) => ({
                            ...v,
                            [check.checkName]: e.target.checked,
                          }))
                        }
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Pass
                    </label>
                  )}
                  {check.type === "visual" && (
                    <textarea
                      required={check.required}
                      value={inspValues[check.checkName] as string}
                      onChange={(e) =>
                        setInspValues((v) => ({ ...v, [check.checkName]: e.target.value }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                      rows={2}
                      placeholder="Visual inspection notes…"
                    />
                  )}
                </div>
              ))}
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
                <input
                  type="text"
                  value={inspNotes}
                  onChange={(e) => setInspNotes(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Optional"
                />
              </div>
              {inspError && <p className="text-sm text-red-600">{inspError}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={resetInspectionModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inspSubmitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {inspSubmitting ? "Saving…" : "Submit Inspection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Material Modal */}
      {showIssueForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Issue Material</h2>
            <form onSubmit={handleIssueMaterial} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Lot</label>
                <select required value={issueLotId} onChange={(e) => setIssueLotId(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select a lot…</option>
                  {availableLots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lot_number} — {l.material_name} ({l.quantity_remaining} remaining)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Quantity</label>
                <input type="number" required min={0.01} step="any" value={issueQty}
                  onChange={(e) => setIssueQty(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="50" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
                <textarea rows={2} value={issueNotes}
                  onChange={(e) => setIssueNotes(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Optional" />
              </div>
              {issueError && <p className="text-sm text-red-600">{issueError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowIssueForm(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={issueSubmitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  {issueSubmitting ? "Issuing…" : "Issue Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NC Form Modal */}
      {showNCForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Report Non-Conformance</h2>
            <form onSubmit={handleReportNC} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">NC Type</label>
                  <select value={ncType} onChange={(e) => setNcType(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500">
                    <option>Dimensional</option>
                    <option>Visual</option>
                    <option>Material</option>
                    <option>Process</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Severity</label>
                  <select value={ncSeverity} onChange={(e) => setNcSeverity(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500">
                    <option>Critical</option>
                    <option>Major</option>
                    <option>Minor</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description</label>
                <textarea required rows={3} value={ncDesc} onChange={(e) => setNcDesc(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Describe the non-conformance…" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Image URLs</label>
                <textarea rows={2} value={ncImageUrls} onChange={(e) => setNcImageUrls(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="One URL per line (optional)" />
              </div>
              {ncError && <p className="text-sm text-red-600">{ncError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowNCForm(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={ncSubmitting}
                  className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                  {ncSubmitting ? "Submitting…" : "Report NC"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
