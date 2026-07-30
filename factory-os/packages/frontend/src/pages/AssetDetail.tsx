import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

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

const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  INACTIVE: "bg-gray-100 text-gray-500",
  UNDER_MAINTENANCE: "bg-yellow-100 text-yellow-700",
  RETIRED: "bg-red-100 text-red-700",
};

export default function AssetDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"info" | "schedules" | "logs" | "tools">("info");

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

  async function fetchAsset() {
    setLoading(true);
    try {
      const { data } = await api.get(`/assets/${id}`);
      setAsset(data);
    } catch { setError("Failed to load asset"); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (id) fetchAsset(); }, [id]);

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setScheduleError("");
    if (!scheduleTitle.trim()) { setScheduleError("Title is required"); return; }
    setScheduleSubmitting(true);
    try {
      let checklist: string[] | undefined;
      if (scheduleChecklist.trim()) checklist = scheduleChecklist.split("\n").map(s => s.trim()).filter(Boolean);
      await api.post(`/assets/${id}/schedules`, { title: scheduleTitle.trim(), description: scheduleDesc.trim() || undefined, frequencyType: scheduleFreqType, frequencyValue: parseInt(scheduleFreqValue, 10), checklist });
      setShowScheduleForm(false);
      await fetchAsset();
    } catch (err: any) { setScheduleError(err?.response?.data?.error || "Failed to create schedule"); }
    finally { setScheduleSubmitting(false); }
  }

  async function handleStartMaintenance(e: React.FormEvent) {
    e.preventDefault();
    setMaintError("");
    if (!maintDesc.trim()) { setMaintError("Description is required"); return; }
    setMaintSubmitting(true);
    try {
      await api.post(`/assets/${id}/maintenance/start`, { type: maintType, description: maintDesc.trim() });
      setShowMaintenanceForm(false);
      await fetchAsset();
    } catch (err: any) { setMaintError(err?.response?.data?.error || "Failed to start maintenance"); }
    finally { setMaintSubmitting(false); }
  }

  if (loading) return <p className="text-gray-500">Loading asset…</p>;
  if (error && !asset) return <div><p className="mb-4 text-red-600">{error}</p><button onClick={() => navigate("/assets")} className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300">← Back to Assets</button></div>;
  if (!asset) return null;

  return (
    <div>
      <button onClick={() => navigate("/assets")} className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800">← Back to Assets</button>

      {/* Header */}
      <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{asset.name}</h1>
            <p className="mt-1 text-sm text-gray-500">{asset.asset_type && `${asset.asset_type} · `}{asset.serial_number || ""}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[asset.status] || "bg-gray-100 text-gray-700"}`}>{asset.status.replace(/_/g, " ")}</span>
            {user?.role === "admin" && asset.status !== "UNDER_MAINTENANCE" && (
              <button onClick={() => { setMaintType("Planned"); setMaintDesc(""); setMaintError(""); setShowMaintenanceForm(true); }} className="rounded-md bg-yellow-600 px-3 py-1 text-xs font-medium text-white hover:bg-yellow-700">Start Maintenance</button>
            )}
          </div>
        </div>
        {asset.location && <p className="mt-2 text-sm text-gray-500">Location: {asset.location}</p>}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg bg-white p-1 shadow-sm">
        {(["info", "schedules", "logs", "tools"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-md px-4 py-2 text-sm font-medium transition ${tab === t ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
            {t === "info" ? "Info" : t === "schedules" ? "Schedules" : t === "logs" ? "Maintenance Logs" : "Tools"}
          </button>
        ))}
      </div>

      {/* Info Tab */}
      {tab === "info" && (
        <div className="rounded-lg bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-800">Asset Information</h3>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-gray-500">Name</dt><dd className="font-medium text-gray-800">{asset.name}</dd></div>
            <div><dt className="text-gray-500">Type</dt><dd className="font-medium text-gray-800">{asset.asset_type || "—"}</dd></div>
            <div><dt className="text-gray-500">Serial Number</dt><dd className="font-medium text-gray-800">{asset.serial_number || "—"}</dd></div>
            <div><dt className="text-gray-500">Location</dt><dd className="font-medium text-gray-800">{asset.location || "—"}</dd></div>
            <div><dt className="text-gray-500">Status</dt><dd className="font-medium text-gray-800">{asset.status}</dd></div>
            <div><dt className="text-gray-500">Created</dt><dd className="font-medium text-gray-800">{new Date(asset.created_at).toLocaleDateString()}</dd></div>
          </dl>
          {asset.metadata && Object.keys(asset.metadata).length > 0 && (
            <div className="mt-4"><h4 className="mb-2 text-sm font-medium text-gray-700">Metadata</h4><pre className="rounded-md bg-gray-50 p-3 text-xs text-gray-600">{JSON.stringify(asset.metadata, null, 2)}</pre></div>
          )}
        </div>
      )}

      {/* Schedules Tab */}
      {tab === "schedules" && (
        <div className="rounded-lg bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-800">Maintenance Schedules ({asset.schedules.length})</h3>
            {user?.role === "admin" && <button onClick={() => { setScheduleTitle(""); setScheduleDesc(""); setScheduleFreqType("calendar"); setScheduleFreqValue("30"); setScheduleChecklist(""); setScheduleError(""); setShowScheduleForm(true); }} className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700">+ Add Schedule</button>}
          </div>
          {asset.schedules.length === 0 ? <div className="px-6 py-8 text-center text-sm text-gray-500">No schedules.</div> : (
            <div className="divide-y divide-gray-100">
              {asset.schedules.map((s: any) => (
                <div key={s.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-gray-800">{s.title}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>{s.is_active ? "Active" : "Inactive"}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{s.description || ""} Every {s.frequency_value} {s.frequency_type}{s.frequency_value !== 1 ? "s" : ""}</p>
                  {s.next_due_at && <p className={`mt-1 text-xs ${new Date(s.next_due_at) <= new Date() ? "text-red-600 font-medium" : "text-gray-400"}`}>Next due: {new Date(s.next_due_at).toLocaleDateString()}</p>}
                  {s.checklist?.length > 0 && <div className="mt-2 text-xs text-gray-500">Checklist: {s.checklist.join(", ")}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Maintenance Logs Tab */}
      {tab === "logs" && (
        <div className="rounded-lg bg-white shadow-sm">
          <div className="border-b border-gray-200 px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-800">Maintenance Logs ({asset.maintenanceLogs.length})</h3>
          </div>
          {asset.maintenanceLogs.length === 0 ? <div className="px-6 py-8 text-center text-sm text-gray-500">No maintenance logs.</div> : (
            <div className="divide-y divide-gray-100">
              {asset.maintenanceLogs.map((l: any) => (
                <div key={l.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-gray-800">{l.type} — {l.description || "No description"}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${l.status === "COMPLETED" ? "bg-green-100 text-green-700" : l.status === "IN_PROGRESS" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-500"}`}>{l.status.replace(/_/g, " ")}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-400">Started: {new Date(l.start_time).toLocaleString()}{l.end_time ? ` · Completed: ${new Date(l.end_time).toLocaleString()}` : ""}</p>
                  {l.performed_by_name && <p className="text-xs text-gray-400">By: {l.performed_by_name}</p>}
                  {l.findings && <p className="mt-1 text-xs text-gray-600">Findings: {l.findings}</p>}
                  {l.actions_taken && <p className="text-xs text-gray-600">Actions: {l.actions_taken}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tools Tab */}
      {tab === "tools" && (
        <div className="rounded-lg bg-white shadow-sm">
          <div className="border-b border-gray-200 px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-800">Assigned Tools ({asset.tools.length})</h3>
          </div>
          {asset.tools.length === 0 ? <div className="px-6 py-8 text-center text-sm text-gray-500">No tools assigned.</div> : (
            <div className="divide-y divide-gray-100">
              {asset.tools.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between px-6 py-4">
                  <div>
                    <p className="font-medium text-gray-800">{t.name}</p>
                    <p className="text-xs text-gray-500">{t.tool_type || ""} {t.serial_number ? `· ${t.serial_number}` : ""}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${t.status === "IN_USE" ? "bg-blue-100 text-blue-700" : t.status === "AVAILABLE" ? "bg-green-100 text-green-700" : t.status === "DAMAGED" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"}`}>{t.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Schedule Modal */}
      {showScheduleForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Create Maintenance Schedule</h2>
            <form onSubmit={handleCreateSchedule} className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Title</label><input type="text" required value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Monthly CNC spindle check" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Description</label><textarea rows={2} value={scheduleDesc} onChange={(e) => setScheduleDesc(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Optional" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Frequency Type</label><select value={scheduleFreqType} onChange={(e) => setScheduleFreqType(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"><option value="calendar">Calendar (days)</option><option value="usage_hours">Usage Hours</option><option value="cycle_count">Cycle Count</option></select></div>
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Frequency Value</label><input type="number" required min={1} value={scheduleFreqValue} onChange={(e) => setScheduleFreqValue(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" /></div>
              </div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Checklist <span className="text-gray-400">(one per line)</span></label><textarea rows={3} value={scheduleChecklist} onChange={(e) => setScheduleChecklist(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Check spindle runout&#10;Measure vibration&#10;Verify coolant flow" /></div>
              {scheduleError && <p className="text-sm text-red-600">{scheduleError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowScheduleForm(false)} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={scheduleSubmitting} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{scheduleSubmitting ? "Creating…" : "Create"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Start Maintenance Modal */}
      {showMaintenanceForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Start Maintenance — {asset.name}</h2>
            <form onSubmit={handleStartMaintenance} className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Type</label><select value={maintType} onChange={(e) => setMaintType(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"><option value="Planned">Planned</option><option value="Unplanned">Unplanned</option><option value="Emergency">Emergency</option></select></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Description</label><textarea required rows={3} value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Describe the maintenance work…" /></div>
              {maintError && <p className="text-sm text-red-600">{maintError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowMaintenanceForm(false)} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={maintSubmitting} className="rounded-md bg-yellow-600 px-4 py-2 text-sm font-semibold text-white hover:bg-yellow-700 disabled:opacity-50">{maintSubmitting ? "Starting…" : "Start Maintenance"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
