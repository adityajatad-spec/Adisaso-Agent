import { useEffect, useState } from "react";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Tool {
  id: string;
  name: string;
  tool_type: string | null;
  serial_number: string | null;
  asset_id: string | null;
  asset_name: string | null;
  location: string | null;
  status: string;
  calibration_due_date: string | null;
  total_life_expected: number | null;
  total_life_used: number;
  last_calibrated_at: string | null;
}

const statusColors: Record<string, string> = {
  AVAILABLE: "bg-green-100 text-green-700",
  IN_USE: "bg-blue-100 text-blue-700",
  DAMAGED: "bg-red-100 text-red-700",
  RETIRED: "bg-gray-100 text-gray-500",
};

export default function Tools() {
  const { user } = useAuth();
  const [tools, setTools] = useState<Tool[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("");
  const [formSerial, setFormSerial] = useState("");
  const [formLife, setFormLife] = useState("");
  const [formCalDue, setFormCalDue] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [issueToolId, setIssueToolId] = useState("");
  const [issueAssetId, setIssueAssetId] = useState("");
  const [issueError, setIssueError] = useState("");

  async function fetchData() {
    setError("");
    setLoading(true);
    try {
      const [toolsRes, assetsRes] = await Promise.all([api.get("/tools"), api.get("/assets")]);
      setTools(toolsRes.data);
      setAssets(assetsRes.data);
    } catch { setError("Failed to load tools"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchData(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formName.trim()) { setFormError("Name is required"); return; }
    setSubmitting(true);
    try {
      await api.post("/tools", { name: formName.trim(), toolType: formType.trim() || undefined, serialNumber: formSerial.trim() || undefined, totalLifeExpected: formLife ? Number(formLife) : undefined, calibrationDueDate: formCalDue || undefined });
      setShowForm(false);
      setSuccess("Tool created!");
      await fetchData();
    } catch (err: any) { setFormError(err?.response?.data?.error || "Failed to create tool"); }
    finally { setSubmitting(false); }
  }

  async function handleIssue(toolId: string) {
    if (!issueAssetId) { setIssueError("Select an asset"); return; }
    try {
      await api.patch(`/tools/${toolId}/issue`, { assetId: issueAssetId });
      setIssueToolId("");
      setIssueAssetId("");
      setSuccess("Tool issued!");
      await fetchData();
    } catch (err: any) { setIssueError(err?.response?.data?.error || "Failed to issue tool"); }
  }

  async function handleReturn(toolId: string) {
    try {
      await api.patch(`/tools/${toolId}/return`);
      setSuccess("Tool returned!");
      await fetchData();
    } catch (err: any) { setError(err?.response?.data?.error || "Failed to return tool"); }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Tool Crib</h1>
        {user?.role === "admin" && <button onClick={() => { setFormName(""); setFormType(""); setFormSerial(""); setFormLife(""); setFormCalDue(""); setFormError(""); setShowForm(true); }} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Add Tool</button>}
      </div>

      {success && <div className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>}
      {error && <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? <p className="text-gray-500">Loading tools…</p> : tools.length === 0 ? <p className="text-gray-500">No tools yet.</p> : (
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Serial #</th>
                <th className="px-4 py-3 font-medium">Location/Asset</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Calibration Due</th>
                <th className="px-4 py-3 font-medium">Life Used</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{t.name}</td>
                  <td className="px-4 py-3 text-gray-600">{t.tool_type || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{t.serial_number || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{t.asset_name || t.location || "—"}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[t.status] || "bg-gray-100 text-gray-700"}`}>{t.status.replace(/_/g, " ")}</span></td>
                  <td className="px-4 py-3">{t.calibration_due_date ? <span className={new Date(t.calibration_due_date) <= new Date() ? "text-red-600 font-medium" : "text-gray-600"}>{new Date(t.calibration_due_date).toLocaleDateString()}</span> : "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{t.total_life_expected ? `${t.total_life_used}/${t.total_life_expected}` : "—"}</td>
                  <td className="px-4 py-3">
                    {user?.role === "admin" && t.status === "AVAILABLE" && (
                      <button onClick={() => { setIssueToolId(t.id); setIssueAssetId(""); setIssueError(""); }} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">Issue</button>
                    )}
                    {user?.role === "admin" && t.status === "IN_USE" && (
                      <button onClick={() => handleReturn(t.id)} className="text-xs font-medium text-green-600 hover:text-green-800">Return</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Issue Tool Modal */}
      {issueToolId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Issue Tool</h2>
            <div className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Assign to Asset</label><select value={issueAssetId} onChange={(e) => setIssueAssetId(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"><option value="">Select asset…</option>{assets.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
              {issueError && <p className="text-sm text-red-600">{issueError}</p>}
              <div className="flex justify-end gap-3">
                <button onClick={() => setIssueToolId("")} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button onClick={() => handleIssue(issueToolId)} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Issue</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Tool Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Add Tool</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Name</label><input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="End Mill 10mm" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Type</label><input type="text" value={formType} onChange={(e) => setFormType(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="End Mill" /></div>
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Serial #</label><input type="text" value={formSerial} onChange={(e) => setFormSerial(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Optional" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Total Life Expected</label><input type="number" min={0} value={formLife} onChange={(e) => setFormLife(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Hours" /></div>
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Calibration Due</label><input type="date" value={formCalDue} onChange={(e) => setFormCalDue(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" /></div>
              </div>
              {formError && <p className="text-sm text-red-600">{formError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={submitting} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{submitting ? "Creating…" : "Create"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
