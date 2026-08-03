import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  CircleSlash2,
  ClipboardList,
  Cpu,
  Hammer,
  MapPin,
  Wrench,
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
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Select, Textarea } from "../components/ui/Input";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";
import { assetStatus, formatDate, formatDateTime, toolStatus } from "../lib/statusMaps";

interface Asset {
  id: string;
  name: string;
  asset_type: string | null;
  location: string | null;
  serial_number: string | null;
  status: string;
  metadata: Record<string, unknown>;
  created_at: string;
  schedules: any[];
  maintenanceLogs: any[];
  tools: any[];
}

const maintStatus: Record<string, "success" | "warning" | "neutral"> = {
  COMPLETED: "success",
  IN_PROGRESS: "warning",
};

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function AssetDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("info");

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleTitle, setScheduleTitle] = useState("");
  const [scheduleDesc, setScheduleDesc] = useState("");
  const [scheduleFreqType, setScheduleFreqType] = useState("calendar");
  const [scheduleFreqValue, setScheduleFreqValue] = useState("30");
  const [scheduleChecklist, setScheduleChecklist] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);

  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [maintType, setMaintType] = useState("Planned");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintError, setMaintError] = useState("");
  const [maintSubmitting, setMaintSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

  async function fetchAsset() {
    setLoading(true);
    try {
      const { data } = await api.get(`/assets/${id}`);
      setAsset(data);
    } catch {
      setError("Failed to load asset");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) fetchAsset();
  }, [id]);

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setScheduleError("");
    if (!scheduleTitle.trim()) {
      setScheduleError("Title is required");
      return;
    }
    setScheduleSubmitting(true);
    try {
      let checklist: string[] | undefined;
      if (scheduleChecklist.trim()) checklist = scheduleChecklist.split("\n").map((s) => s.trim()).filter(Boolean);
      await api.post(`/assets/${id}/schedules`, {
        title: scheduleTitle.trim(),
        description: scheduleDesc.trim() || undefined,
        frequencyType: scheduleFreqType,
        frequencyValue: parseInt(scheduleFreqValue, 10),
        checklist,
      });
      setShowScheduleForm(false);
      await fetchAsset();
    } catch (err: any) {
      setScheduleError(err?.response?.data?.error || "Failed to create schedule");
    } finally {
      setScheduleSubmitting(false);
    }
  }

  async function handleStartMaintenance(e: React.FormEvent) {
    e.preventDefault();
    setMaintError("");
    if (!maintDesc.trim()) {
      setMaintError("Description is required");
      return;
    }
    setMaintSubmitting(true);
    try {
      await api.post(`/assets/${id}/maintenance/start`, { type: maintType, description: maintDesc.trim() });
      setShowMaintenanceForm(false);
      await fetchAsset();
    } catch (err: any) {
      setMaintError(err?.response?.data?.error || "Failed to start maintenance");
    } finally {
      setMaintSubmitting(false);
    }
  }

  function openScheduleForm() {
    setScheduleTitle("");
    setScheduleDesc("");
    setScheduleFreqType("calendar");
    setScheduleFreqValue("30");
    setScheduleChecklist("");
    setScheduleError("");
    setShowScheduleForm(true);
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

  if (error && !asset) {
    return (
      <Card>
        <EmptyState
          icon={<CircleSlash2 className="h-5 w-5" aria-hidden />}
          title="Failed to load asset"
          description={error}
          action={
            <Button variant="outline" onClick={() => navigate("/assets")} iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              Back to Assets
            </Button>
          }
        />
      </Card>
    );
  }

  if (!asset) return null;

  const infoRows = [
    { label: "Name", value: asset.name },
    { label: "Type", value: asset.asset_type || "—" },
    { label: "Serial Number", value: asset.serial_number || "—", mono: true },
    { label: "Location", value: asset.location || "—" },
    { label: "Status", value: titleCase(asset.status) },
    { label: "Created", value: formatDate(asset.created_at) },
  ];

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <button
          onClick={() => navigate("/assets")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Assets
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
        title={asset.name}
        subtitle={
          <>
            {asset.asset_type && <span className="font-medium text-slate-600">{asset.asset_type}</span>}
            {asset.serial_number && <span className="ml-3 font-mono text-xs">{asset.serial_number}</span>}
            {asset.location && (
              <span className="ml-3 inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {asset.location}
              </span>
            )}
          </>
        }
        breadcrumb={
          <StatusBadge status={titleCase(asset.status)} map={assetStatus} />
        }
        actions={
          isAdmin && asset.status !== "UNDER_MAINTENANCE" && (
            <Button
              variant="secondary"
              className="bg-amber-500 text-white hover:bg-amber-600"
              onClick={() => {
                setMaintType("Planned");
                setMaintDesc("");
                setMaintError("");
                setShowMaintenanceForm(true);
              }}
              iconLeft={<Wrench className="h-4 w-4" aria-hidden />}
            >
              Start Maintenance
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "info", label: <span className="inline-flex items-center gap-1.5"><Cpu className="h-4 w-4" aria-hidden />Info</span> },
          { value: "schedules", label: <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden />Schedules ({asset.schedules.length})</span> },
          { value: "logs", label: <span className="inline-flex items-center gap-1.5"><ClipboardList className="h-4 w-4" aria-hidden />Maintenance Logs ({asset.maintenanceLogs.length})</span> },
          { value: "tools", label: <span className="inline-flex items-center gap-1.5"><Hammer className="h-4 w-4" aria-hidden />Tools ({asset.tools.length})</span> },
        ]}
      />

      {tab === "info" && (
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Asset Information</h3>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {infoRows.map((r) => (
              <div key={r.label} className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
                <dt className="text-xs text-slate-500">{r.label}</dt>
                <dd className={r.mono ? "mt-0.5 font-mono text-sm font-medium text-slate-800" : "mt-0.5 text-sm font-medium text-slate-800"}>
                  {r.value}
                </dd>
              </div>
            ))}
          </dl>
          {asset.metadata && Object.keys(asset.metadata).length > 0 && (
            <div className="mt-4">
              <h4 className="mb-2 text-sm font-medium text-slate-700">Metadata</h4>
              <pre className="overflow-x-auto rounded-xl bg-slate-50 p-4 font-mono text-xs text-slate-600">
                {JSON.stringify(asset.metadata, null, 2)}
              </pre>
            </div>
          )}
        </Card>
      )}

      {tab === "schedules" && (
        <Card
          noPadding
          title="Maintenance Schedules"
          subtitle={`${asset.schedules.length} defined`}
          action={
            isAdmin && (
              <Button size="sm" variant="outline" onClick={openScheduleForm} iconLeft={<CalendarClock className="h-4 w-4" aria-hidden />}>
                Add Schedule
              </Button>
            )
          }
        >
          {asset.schedules.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" aria-hidden />}
              title="No schedules"
              description={isAdmin ? "Create a recurring maintenance schedule for this asset." : undefined}
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {asset.schedules.map((s: any) => {
                const overdue = s.next_due_at && new Date(s.next_due_at) <= new Date();
                return (
                  <div key={s.id} className="px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-800">{s.title}</p>
                      <Badge variant={s.is_active ? "success" : "neutral"} size="sm">
                        {s.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {s.description ? `${s.description} · ` : ""}
                      Every {s.frequency_value} {s.frequency_type}
                      {s.frequency_value !== 1 ? "s" : ""}
                    </p>
                    {s.next_due_at && (
                      <p className={`mt-1 text-xs ${overdue ? "font-medium text-red-600" : "text-slate-400"}`}>
                        Next due: {formatDate(s.next_due_at)}
                        {overdue && " (overdue)"}
                      </p>
                    )}
                    {s.checklist?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.checklist.map((c: string, i: number) => (
                          <Badge key={i} variant="neutral" size="sm">
                            {c}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === "logs" && (
        <Card
          noPadding
          title="Maintenance Logs"
          subtitle={`${asset.maintenanceLogs.length} recorded`}
        >
          {asset.maintenanceLogs.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" aria-hidden />}
              title="No maintenance logs"
            />
          ) : (
            <div className="divide-y divide-slate-50">
              {asset.maintenanceLogs.map((l: any) => (
                <div key={l.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-slate-800">
                      {l.type} — {l.description || "No description"}
                    </p>
                    <StatusBadge status={titleCase(l.status)} map={maintStatus} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Started {formatDateTime(l.start_time)}
                    {l.end_time ? ` · Completed ${formatDateTime(l.end_time)}` : ""}
                  </p>
                  {l.performed_by_name && <p className="text-xs text-slate-400">By: {l.performed_by_name}</p>}
                  {l.findings && <p className="mt-1 text-xs text-slate-600">Findings: {l.findings}</p>}
                  {l.actions_taken && <p className="text-xs text-slate-600">Actions: {l.actions_taken}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "tools" && (
        <Card
          noPadding
          title="Assigned Tools"
          subtitle={`${asset.tools.length} tools on this asset`}
        >
          {asset.tools.length === 0 ? (
            <EmptyState icon={<Hammer className="h-5 w-5" aria-hidden />} title="No tools assigned" />
          ) : (
            <div className="divide-y divide-slate-50">
              {asset.tools.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-medium text-slate-800">{t.name}</p>
                    <p className="text-xs text-slate-500">
                      {t.tool_type || ""} {t.serial_number ? `· ${t.serial_number}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={t.status} map={toolStatus} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={showScheduleForm}
        onClose={() => setShowScheduleForm(false)}
        title="Create Maintenance Schedule"
        description="Define when this asset should be serviced"
      >
        <form onSubmit={handleCreateSchedule} className="space-y-4">
          <Field label="Title" htmlFor="sched-title" required>
            <Input id="sched-title" required value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} placeholder="Monthly CNC spindle check" />
          </Field>
          <Field label="Description" htmlFor="sched-desc">
            <Textarea id="sched-desc" rows={2} value={scheduleDesc} onChange={(e) => setScheduleDesc(e.target.value)} placeholder="Optional" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Frequency Type" htmlFor="sched-freq-type">
              <Select id="sched-freq-type" value={scheduleFreqType} onChange={(e) => setScheduleFreqType(e.target.value)}>
                <option value="calendar">Calendar (days)</option>
                <option value="usage_hours">Usage Hours</option>
                <option value="cycle_count">Cycle Count</option>
              </Select>
            </Field>
            <Field label="Frequency Value" htmlFor="sched-freq-value" required>
              <Input id="sched-freq-value" type="number" required min={1} value={scheduleFreqValue} onChange={(e) => setScheduleFreqValue(e.target.value)} />
            </Field>
          </div>
          <Field label="Checklist" htmlFor="sched-checklist" help="One item per line">
            <Textarea
              id="sched-checklist"
              rows={3}
              value={scheduleChecklist}
              onChange={(e) => setScheduleChecklist(e.target.value)}
              placeholder={"Check spindle runout\nMeasure vibration\nVerify coolant flow"}
            />
          </Field>
          {scheduleError && <p className="text-sm text-red-600">{scheduleError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowScheduleForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={scheduleSubmitting}>
              {scheduleSubmitting ? "Creating…" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showMaintenanceForm}
        onClose={() => setShowMaintenanceForm(false)}
        title={`Start Maintenance — ${asset.name}`}
        description="Mark this asset as under maintenance"
      >
        <form onSubmit={handleStartMaintenance} className="space-y-4">
          <Field label="Type" htmlFor="maint-type">
            <Select id="maint-type" value={maintType} onChange={(e) => setMaintType(e.target.value)}>
              <option value="Planned">Planned</option>
              <option value="Unplanned">Unplanned</option>
              <option value="Emergency">Emergency</option>
            </Select>
          </Field>
          <Field label="Description" htmlFor="maint-desc" required>
            <Textarea id="maint-desc" required rows={3} value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} placeholder="Describe the maintenance work…" />
          </Field>
          {maintError && <p className="text-sm text-red-600">{maintError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowMaintenanceForm(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-amber-500 hover:bg-amber-600" loading={maintSubmitting}>
              {maintSubmitting ? "Starting…" : "Start Maintenance"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
