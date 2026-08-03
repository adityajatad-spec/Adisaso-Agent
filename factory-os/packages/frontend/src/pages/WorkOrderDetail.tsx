import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Factory,
  FlaskConical,
  PackagePlus,
  Plus,
  ShieldAlert,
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
import ProgressBar from "../components/ui/ProgressBar";
import { Field, Input, Select, Textarea } from "../components/ui/Input";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";
import {
  formatDate,
  formatDateTime,
  ncStatus,
  priorityStatus,
  severityStatus,
  stepStatus,
  workOrderStatus,
} from "../lib/statusMaps";
import { cn } from "../lib/cn";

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

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function WorkOrderDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [wo, setWo] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("routing");

  const [prodStepId, setProdStepId] = useState("");
  const [prodGood, setProdGood] = useState("");
  const [prodReject, setProdReject] = useState("");
  const [prodNotes, setProdNotes] = useState("");
  const [prodError, setProdError] = useState("");

  const [inspections, setInspections] = useState<InspectionResult[]>([]);

  const [inspRoutingId, setInspRoutingId] = useState("");
  const [inspTemplate, setInspTemplate] = useState<InspectionTemplate | null>(null);
  const [inspValues, setInspValues] = useState<Record<string, unknown>>({});
  const [inspNotes, setInspNotes] = useState("");
  const [inspError, setInspError] = useState("");
  const [inspSubmitting, setInspSubmitting] = useState(false);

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

  function openNCForm() {
    setNcType("Dimensional");
    setNcSeverity("Major");
    setNcDesc("");
    setNcImageUrls("");
    setNcError("");
    setShowNCForm(true);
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

  if (error && !wo) {
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" aria-hidden />}
          title="Failed to load work order"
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

  if (!wo) return null;

  const canRelease = wo.status === "DRAFT" && user?.role === "admin";
  const canStartStep = ["RELEASED", "IN_PROGRESS"].includes(wo.status);
  const canAct = user && ["admin", "operator"].includes(user.role) && canStartStep;
  const canManageMaterials = user?.role === "admin";
  const progressPct =
    wo.quantity_ordered > 0
      ? Math.min(100, Math.round((wo.quantity_produced / wo.quantity_ordered) * 100))
      : 0;

  const traceColumns: Column<MaterialTraceItem>[] = [
    { header: "Lot Number", accessor: (t) => <span className="font-medium text-slate-800">{t.lot_number}</span> },
    { header: "Material", accessor: (t) => <span className="text-slate-600">{t.material_name}</span> },
    { header: "Quantity", accessor: (t) => <span className="text-slate-800">{t.quantity} {t.unit || ""}</span> },
    { header: "Issued By", accessor: (t) => <span className="text-slate-600">{t.issued_by_name}</span>, hideOnMobile: true },
    { header: "Date", accessor: (t) => <span className="text-slate-500">{formatDate(t.issued_date)}</span>, hideOnMobile: true },
  ];

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <button
          onClick={() => navigate("/work-orders")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Work Orders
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
        title={wo.order_number}
        subtitle={
          <>
            {wo.part_number && (
              <span className="inline-flex items-center gap-1">
                <Factory className="h-3.5 w-3.5" aria-hidden />
                {wo.part_number}
              </span>
            )}
            {wo.customer_po && <span className="ml-3">PO: {wo.customer_po}</span>}
            <span className="ml-3 text-slate-400">Created {formatDate(wo.created_at)}</span>
          </>
        }
        breadcrumb={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={titleCase(wo.status)} map={workOrderStatus} />
            <Badge variant={priorityStatus[wo.priority] ?? "neutral"} size="sm">
              {wo.priority} priority
            </Badge>
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            {canRelease && (
              <Button onClick={handleRelease}>Release</Button>
            )}
            {canAct && (
              <Button variant="danger" onClick={openNCForm} iconLeft={<ShieldAlert className="h-4 w-4" aria-hidden />}>
                Report Non-Conformance
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-slate-500">
            Production Progress: <span className="text-slate-900">{wo.quantity_produced}</span>
            {" / "}
            <span className="text-slate-900">{wo.quantity_ordered}</span>
          </p>
          <span className="text-sm font-semibold text-slate-700">{progressPct}%</span>
        </div>
        <ProgressBar value={progressPct} className="mt-2" size="lg" animated={wo.status === "IN_PROGRESS"} />
      </Card>

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: "routing", label: <span className="inline-flex items-center gap-1.5"><Factory className="h-4 w-4" aria-hidden />Routing</span> },
          { value: "inspections", label: <span className="inline-flex items-center gap-1.5"><ClipboardCheck className="h-4 w-4" aria-hidden />Inspections ({inspections.length})</span> },
          { value: "ncs", label: <span className="inline-flex items-center gap-1.5"><ShieldAlert className="h-4 w-4" aria-hidden />Non-Conformances ({ncs.length})</span> },
          { value: "materials", label: <span className="inline-flex items-center gap-1.5"><PackagePlus className="h-4 w-4" aria-hidden />Materials ({traceability.length})</span> },
        ]}
      />

      {activeTab === "routing" && (
        <Card noPadding>
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Routing Steps</h2>
          </div>
          {wo.routing.length === 0 ? (
            <EmptyState icon={<Factory className="h-5 w-5" aria-hidden />} title="No routing steps" />
          ) : (
            <ol className="p-2 sm:p-3">
              {wo.routing.map((step, index) => {
                const isInProgress = step.status === "IN_PROGRESS";
                const isPending = step.status === "PENDING";
                return (
                  <li key={step.id} className="relative flex flex-col gap-3 px-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                    {index < wo.routing.length - 1 && (
                      <span className="absolute left-8 top-14 h-[calc(100%-28px)] w-px bg-slate-200" aria-hidden />
                    )}
                    <div className="flex flex-1 gap-4">
                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                          step.status === "COMPLETED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                            : step.status === "IN_PROGRESS"
                              ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                              : "border-slate-200 bg-slate-50 text-slate-400",
                        )}
                      >
                        {step.sequence_number}
                      </div>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900">{step.step_name}</h3>
                          <StatusBadge status={titleCase(step.status)} map={stepStatus} />
                        </div>
                        {step.started_at && (
                          <p className="mt-0.5 text-xs text-slate-400">
                            Started {formatDateTime(step.started_at)}
                            {step.completed_at && <> · Completed {formatDateTime(step.completed_at)}</>}
                          </p>
                        )}
                        {step.notes && <p className="mt-0.5 text-xs text-slate-500">Notes: {step.notes}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      {isPending && canAct && (
                        <Button size="sm" onClick={() => handleStartStep(step.id)}>
                          Start
                        </Button>
                      )}
                      {isInProgress && (
                        <>
                          <Button size="sm" variant="danger" onClick={() => handleCompleteStep(step.id)}>
                            Complete
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openProdForm(step.id)}>
                            Log Production
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openInspectionModal(step.id, step.step_id)}>
                            Log Inspection
                          </Button>
                        </>
                      )}
                      {(step.status === "COMPLETED" || step.status === "SKIPPED") && (
                        <Button size="sm" variant="outline" onClick={() => openInspectionModal(step.id, step.step_id)}>
                          Log Inspection
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      )}

      {activeTab === "inspections" && (
        <Card noPadding>
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Inspections ({inspections.length})</h2>
          </div>
          {inspections.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-5 w-5" aria-hidden />}
              title="No inspections logged"
              description="Use 'Log Inspection' on an in-progress or completed routing step."
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {inspections.map((ins) => (
                <div key={ins.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-800">{ins.template_name || "Inspection"}</span>
                    <Badge variant={ins.overall_result === "PASS" ? "success" : "danger"}>
                      {ins.overall_result}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(ins.created_at)}</p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {ins.result.map((r, i) => (
                      <div key={i} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <span className="text-slate-500">{r.checkName}:</span>
                        <span className="font-medium text-slate-700">{String(r.value)}</span>
                        {r.passed ? (
                          <CircleCheck className="ml-auto h-3.5 w-3.5 text-emerald-600" aria-hidden />
                        ) : (
                          <CircleX className="ml-auto h-3.5 w-3.5 text-red-600" aria-hidden />
                        )}
                      </div>
                    ))}
                  </div>
                  {ins.notes && <p className="mt-1 text-xs text-slate-400">Notes: {ins.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === "materials" && (
        <Card
          noPadding
          title="Materials Issued"
          subtitle="Lot traceability for this work order"
          action={
            canManageMaterials && (
              <Button size="sm" variant="outline" onClick={openIssueModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                Issue Material
              </Button>
            )
          }
        >
          <Table
            columns={traceColumns}
            data={traceability}
            rowKey={(t) => t.id}
            empty={
              <EmptyState
                icon={<PackagePlus className="h-5 w-5" aria-hidden />}
                title="No materials issued"
                description={canManageMaterials ? "Issue a lot from inventory to this work order." : undefined}
              />
            }
          />
        </Card>
      )}

      {activeTab === "ncs" && (
        <Card
          noPadding
          title="Non-Conformances"
          subtitle="Quality issues reported on this order"
          action={
            canAct && (
              <Button size="sm" variant="danger" onClick={openNCForm} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                Report NC
              </Button>
            )
          }
        >
          {ncs.length === 0 ? (
            <EmptyState
              icon={<ShieldAlert className="h-5 w-5" aria-hidden />}
              title="No non-conformances"
              description="Quality looks good on this work order."
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {ncs.map((nc) => (
                <div key={nc.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={severityStatus[nc.severity] ?? "neutral"} size="sm">
                        {nc.severity}
                      </Badge>
                      <span className="text-xs text-slate-500">{nc.nc_type}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{nc.description}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {nc.reported_by_name} · {formatDate(nc.created_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={titleCase(nc.status)} map={ncStatus} />
                    <a
                      href={`/non-conformances/${nc.id}`}
                      className="text-xs font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
                    >
                      View
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {prodStepId && (
        <Card>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Log Production — {wo.routing.find((s) => s.id === prodStepId)?.step_name}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setProdStepId("")}>
              Cancel
            </Button>
          </div>
          <form onSubmit={handleLogProduction} className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Good Qty" htmlFor="prod-good" required>
              <Input id="prod-good" type="number" required min={1} value={prodGood} onChange={(e) => setProdGood(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Reject Qty" htmlFor="prod-reject">
              <Input id="prod-reject" type="number" min={0} value={prodReject} onChange={(e) => setProdReject(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Notes" htmlFor="prod-notes">
              <Input id="prod-notes" value={prodNotes} onChange={(e) => setProdNotes(e.target.value)} placeholder="Optional" />
            </Field>
            {prodError && <p className="text-xs text-red-600 sm:col-span-3">{prodError}</p>}
            <div className="flex justify-end gap-2 sm:col-span-3">
              <Button type="submit">Log Production</Button>
            </div>
          </form>
        </Card>
      )}

      <Modal
        open={!!inspTemplate}
        onClose={resetInspectionModal}
        title={inspTemplate ? `Log Inspection — ${inspTemplate.name}` : "Log Inspection"}
        description="Record measurements and results against the step's inspection template"
      >
        {inspTemplate && (
          <form onSubmit={handleLogInspection} className="space-y-4">
            {inspTemplate.checks.map((check) => (
              <div key={check.checkName}>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {check.checkName}
                  {check.unit && <span className="text-slate-400"> ({check.unit})</span>}
                  {check.specMin !== null && check.specMax !== null && (
                    <span className="ml-1 text-xs text-slate-400">
                      [{check.specMin} – {check.specMax}]
                    </span>
                  )}
                </label>
                {check.type === "numeric" && (
                  <Input
                    type="number"
                    step="any"
                    required={check.required}
                    value={inspValues[check.checkName] as string}
                    onChange={(e) => setInspValues((v) => ({ ...v, [check.checkName]: e.target.value }))}
                    placeholder={`${check.specMin ?? "—"} – ${check.specMax ?? "—"}`}
                  />
                )}
                {check.type === "pass_fail" && (
                  <div className="flex gap-4">
                    {["pass", "fail"].map((opt) => (
                      <label key={opt} className="flex items-center gap-1.5 text-sm text-slate-700">
                        <input
                          type="radio"
                          name={check.checkName}
                          value={opt}
                          checked={inspValues[check.checkName] === opt}
                          onChange={() => setInspValues((v) => ({ ...v, [check.checkName]: opt }))}
                          className="h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        {opt === "pass" ? "Pass" : "Fail"}
                      </label>
                    ))}
                  </div>
                )}
                {check.type === "boolean" && (
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={!!inspValues[check.checkName]}
                      onChange={(e) =>
                        setInspValues((v) => ({ ...v, [check.checkName]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Pass
                  </label>
                )}
                {check.type === "visual" && (
                  <Textarea
                    required={check.required}
                    value={inspValues[check.checkName] as string}
                    onChange={(e) => setInspValues((v) => ({ ...v, [check.checkName]: e.target.value }))}
                    rows={2}
                    placeholder="Visual inspection notes…"
                  />
                )}
              </div>
            ))}
            <Field label="Notes" htmlFor="insp-notes">
              <Input id="insp-notes" value={inspNotes} onChange={(e) => setInspNotes(e.target.value)} placeholder="Optional" />
            </Field>
            {inspError && <p className="text-sm text-red-600">{inspError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={resetInspectionModal}>
                Cancel
              </Button>
              <Button type="submit" loading={inspSubmitting}>
                {inspSubmitting ? "Saving…" : "Submit Inspection"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={showIssueForm}
        onClose={() => setShowIssueForm(false)}
        title="Issue Material"
        description="Issue a lot from inventory to this work order"
      >
        <form onSubmit={handleIssueMaterial} className="space-y-4">
          <Field label="Lot" htmlFor="issue-lot" required>
            <Select id="issue-lot" required value={issueLotId} onChange={(e) => setIssueLotId(e.target.value)}>
              <option value="">Select a lot…</option>
              {availableLots.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.lot_number} — {l.material_name} ({l.quantity_remaining} remaining)
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Quantity" htmlFor="issue-qty" required>
            <Input id="issue-qty" type="number" required min={0.01} step="any" value={issueQty} onChange={(e) => setIssueQty(e.target.value)} placeholder="50" />
          </Field>
          <Field label="Notes" htmlFor="issue-notes">
            <Textarea id="issue-notes" rows={2} value={issueNotes} onChange={(e) => setIssueNotes(e.target.value)} placeholder="Optional" />
          </Field>
          {issueError && <p className="text-sm text-red-600">{issueError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowIssueForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={issueSubmitting}>
              {issueSubmitting ? "Issuing…" : "Issue Material"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showNCForm}
        onClose={() => setShowNCForm(false)}
        title="Report Non-Conformance"
        description="Log a quality issue on this work order"
      >
        <form onSubmit={handleReportNC} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="NC Type" htmlFor="nc-type">
              <Select id="nc-type" value={ncType} onChange={(e) => setNcType(e.target.value)}>
                <option>Dimensional</option>
                <option>Visual</option>
                <option>Material</option>
                <option>Process</option>
              </Select>
            </Field>
            <Field label="Severity" htmlFor="nc-severity">
              <Select id="nc-severity" value={ncSeverity} onChange={(e) => setNcSeverity(e.target.value)}>
                <option>Critical</option>
                <option>Major</option>
                <option>Minor</option>
              </Select>
            </Field>
          </div>
          <Field label="Description" htmlFor="nc-desc" required>
            <Textarea id="nc-desc" required rows={3} value={ncDesc} onChange={(e) => setNcDesc(e.target.value)} placeholder="Describe the non-conformance…" />
          </Field>
          <Field label="Image URLs" htmlFor="nc-images" help="One URL per line">
            <Textarea id="nc-images" rows={2} value={ncImageUrls} onChange={(e) => setNcImageUrls(e.target.value)} placeholder="One URL per line (optional)" />
          </Field>
          {ncError && <p className="text-sm text-red-600">{ncError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowNCForm(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={ncSubmitting}>
              {ncSubmitting ? "Submitting…" : "Report NC"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
