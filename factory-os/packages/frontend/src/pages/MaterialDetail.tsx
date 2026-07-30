import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Material {
  id: string;
  name: string;
  code: string | null;
  unit: string | null;
  current_stock: number;
  min_stock_level: number | null;
  attributes: Record<string, unknown>;
  created_at: string;
}

interface Lot {
  id: string;
  lot_number: string;
  supplier_name: string | null;
  received_date: string | null;
  quantity_received: number;
  quantity_remaining: number;
  test_certificate_number: string | null;
  test_certificate_url: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

interface Issue {
  id: string;
  lot_id: string;
  lot_number: string;
  work_order_id: string | null;
  quantity: number;
  issued_date: string;
  issued_by_name: string;
  notes: string | null;
}

const lotStatusColors: Record<string, string> = {
  RECEIVED: "bg-blue-100 text-blue-700",
  INSPECTION: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function MaterialDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [material, setMaterial] = useState<Material | null>(null);
  const [lots, setLots] = useState<Lot[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showReceiveForm, setShowReceiveForm] = useState(false);
  const [recLotNumber, setRecLotNumber] = useState("");
  const [recSupplier, setRecSupplier] = useState("");
  const [recQuantity, setRecQuantity] = useState("");
  const [recCertNumber, setRecCertNumber] = useState("");
  const [recCertUrl, setRecCertUrl] = useState("");
  const [recNotes, setRecNotes] = useState("");
  const [recError, setRecError] = useState("");
  const [recSubmitting, setRecSubmitting] = useState(false);

  async function fetchMaterial() {
    try {
      const { data } = await api.get(`/materials/${id}`);
      setMaterial(data);
    } catch {
      setError("Failed to load material");
    }
  }

  async function fetchLots() {
    try {
      const { data } = await api.get(`/materials/lots?materialId=${id}`);
      setLots(data);
    } catch {
      // non-critical
    }
  }

  async function fetchIssues() {
    try {
      const { data } = await api.get(`/materials/issues`);
      setIssues(data.filter((i: Issue) => i.lot_id === lots.find((l) => l.id === i.lot_id)?.id || lots.some((l) => l.id === i.lot_id)));
    } catch {
      // non-critical
    }
  }

  useEffect(() => {
    if (id) {
      fetchMaterial();
      fetchLots();
    }
  }, [id]);

  useEffect(() => {
    if (lots.length > 0) fetchIssues();
  }, [lots]);

  async function handleReceiveLot(e: React.FormEvent) {
    e.preventDefault();
    setRecError("");

    if (!recLotNumber.trim() || !recQuantity) {
      setRecError("Lot number and quantity are required");
      return;
    }

    setRecSubmitting(true);
    try {
      await api.post("/materials/lots", {
        materialId: id,
        lotNumber: recLotNumber.trim(),
        supplierName: recSupplier.trim() || undefined,
        quantityReceived: Number(recQuantity),
        testCertificateNumber: recCertNumber.trim() || undefined,
        testCertificateUrl: recCertUrl.trim() || undefined,
        notes: recNotes.trim() || undefined,
      });
      setShowReceiveForm(false);
      await fetchMaterial();
      await fetchLots();
    } catch (err: any) {
      setRecError(err?.response?.data?.error || "Failed to receive lot");
    } finally {
      setRecSubmitting(false);
    }
  }

  const materialIssues = issues.filter((i) => lots.some((l) => l.id === i.lot_id));

  if (loading && !material) {
    return <p className="text-gray-500">Loading material…</p>;
  }

  if (error && !material) {
    return (
      <div>
        <p className="mb-4 text-red-600">{error}</p>
        <button
          onClick={() => navigate("/materials")}
          className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300"
        >
          ← Back to Materials
        </button>
      </div>
    );
  }

  if (!material) return null;

  return (
    <div>
      <button
        onClick={() => navigate("/materials")}
        className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
      >
        ← Back to Materials
      </button>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Material Info */}
      <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{material.name}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {material.code && `${material.code} · `}
              {material.unit && `Unit: ${material.unit}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500">Current Stock</p>
            <p className={`text-2xl font-bold ${Number(material.current_stock) <= (material.min_stock_level ?? 0) ? "text-red-600" : "text-green-600"}`}>
              {material.current_stock} {material.unit || ""}
            </p>
            {material.min_stock_level !== null && (
              <p className="text-xs text-gray-400">Min: {material.min_stock_level}</p>
            )}
          </div>
        </div>
        {material.attributes && Object.keys(material.attributes).length > 0 && (
          <div className="mt-4 text-sm text-gray-600">
            <span className="font-medium text-gray-700">Attributes:</span>{" "}
            {JSON.stringify(material.attributes)}
          </div>
        )}
        {user?.role === "admin" && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                setRecLotNumber("");
                setRecSupplier("");
                setRecQuantity("");
                setRecCertNumber("");
                setRecCertUrl("");
                setRecNotes("");
                setRecError("");
                setShowReceiveForm(true);
              }}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Receive Lot
            </button>
          </div>
        )}
      </div>

      {/* Lots Table */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">Lots ({lots.length})</h2>
        </div>
        {lots.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No lots received yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-4 py-3 font-medium">Lot #</th>
                  <th className="px-4 py-3 font-medium">Supplier</th>
                  <th className="px-4 py-3 font-medium">Received</th>
                  <th className="px-4 py-3 font-medium">Qty Received</th>
                  <th className="px-4 py-3 font-medium">Qty Remaining</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{lot.lot_number}</td>
                    <td className="px-4 py-3 text-gray-600">{lot.supplier_name || "—"}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {lot.received_date ? new Date(lot.received_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-800">{lot.quantity_received}</td>
                    <td className="px-4 py-3">
                      <span className={`font-medium ${Number(lot.quantity_remaining) <= 0 ? "text-red-600" : "text-gray-800"}`}>
                        {lot.quantity_remaining}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${lotStatusColors[lot.status] || "bg-gray-100 text-gray-700"}`}>
                        {lot.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Issue History */}
      <div className="mb-6 rounded-lg bg-white shadow-sm">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">Issue History ({materialIssues.length})</h2>
        </div>
        {materialIssues.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No material issued yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Lot #</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="px-4 py-3 font-medium">Issued By</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {materialIssues.map((issue) => (
                  <tr key={issue.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(issue.issued_date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800">{issue.lot_number}</td>
                    <td className="px-4 py-3 text-gray-800">{issue.quantity}</td>
                    <td className="px-4 py-3 text-gray-600">{issue.issued_by_name}</td>
                    <td className="px-4 py-3 text-gray-500">{issue.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receive Lot Modal */}
      {showReceiveForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Receive Lot — {material.name}</h2>
            <form onSubmit={handleReceiveLot} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Lot Number</label>
                <input type="text" required value={recLotNumber}
                  onChange={(e) => setRecLotNumber(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="LOT-2026-001" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Supplier</label>
                  <input type="text" value={recSupplier}
                    onChange={(e) => setRecSupplier(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="Metals Inc" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Quantity</label>
                  <input type="number" required min={0.01} step="any" value={recQuantity}
                    onChange={(e) => setRecQuantity(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Test Certificate #</label>
                  <input type="text" value={recCertNumber}
                    onChange={(e) => setRecCertNumber(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="Optional" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Cert URL</label>
                  <input type="url" value={recCertUrl}
                    onChange={(e) => setRecCertUrl(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="https://…" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
                <input type="text" value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Optional" />
              </div>
              {recError && <p className="text-sm text-red-600">{recError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowReceiveForm(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={recSubmitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  {recSubmitting ? "Receiving…" : "Receive Lot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
