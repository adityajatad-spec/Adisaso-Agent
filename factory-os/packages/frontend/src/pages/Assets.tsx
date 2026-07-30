import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Asset {
  id: string;
  name: string;
  asset_type: string | null;
  location: string | null;
  serial_number: string | null;
  status: string;
  overdue_maintenance_count: number;
}

const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  INACTIVE: "bg-gray-100 text-gray-500",
  UNDER_MAINTENANCE: "bg-yellow-100 text-yellow-700",
  RETIRED: "bg-red-100 text-red-700",
};

export default function Assets() {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formSerial, setFormSerial] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchAssets() {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get("/assets");
      setAssets(data);
    } catch {
      setError("Failed to load assets");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchAssets(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formName.trim()) { setFormError("Name is required"); return; }
    setSubmitting(true);
    try {
      await api.post("/assets", { name: formName.trim(), assetType: formType.trim() || undefined, location: formLocation.trim() || undefined, serialNumber: formSerial.trim() || undefined });
      setShowForm(false);
      setSuccess("Asset created!");
      await fetchAssets();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create asset");
    } finally { setSubmitting(false); }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Assets</h1>
        {user?.role === "admin" && (
          <button onClick={() => { setFormName(""); setFormType(""); setFormLocation(""); setFormSerial(""); setFormError(""); setShowForm(true); }}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Add Asset</button>
        )}
      </div>

      {success && <div className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>}
      {error && <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? <p className="text-gray-500">Loading assets…</p> : assets.length === 0 ? <p className="text-gray-500">No assets yet.</p> : (
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Serial #</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Overdue PMs</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{a.name}</td>
                  <td className="px-4 py-3 text-gray-600">{a.asset_type || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{a.location || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{a.serial_number || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[a.status] || "bg-gray-100 text-gray-700"}`}>{a.status.replace(/_/g, " ")}</span>
                  </td>
                  <td className="px-4 py-3">{a.overdue_maintenance_count > 0 ? <span className="font-medium text-red-600">{a.overdue_maintenance_count}</span> : <span className="text-gray-400">0</span>}</td>
                  <td className="px-4 py-3"><Link to={`/assets/${a.id}`} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Add Asset</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Name</label><input type="text" required value={formName} onChange={(e) => setFormName(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="CNC-01" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Type</label><input type="text" value={formType} onChange={(e) => setFormType(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="CNC Mill" /></div>
                <div><label className="mb-1 block text-sm font-medium text-gray-700">Serial #</label><input type="text" value={formSerial} onChange={(e) => setFormSerial(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="SN-001" /></div>
              </div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Location</label><input type="text" value={formLocation} onChange={(e) => setFormLocation(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" placeholder="Building A, Floor 1" /></div>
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
