import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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
}

export default function Materials() {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formUnit, setFormUnit] = useState("");
  const [formMinStock, setFormMinStock] = useState("");
  const [formAttributes, setFormAttributes] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchMaterials() {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get("/materials");
      setMaterials(data);
    } catch {
      setError("Failed to load materials");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMaterials();
  }, []);

  function openCreateModal() {
    setFormName("");
    setFormCode("");
    setFormUnit("");
    setFormMinStock("");
    setFormAttributes("");
    setFormError("");
    setShowForm(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Name is required");
      return;
    }

    setSubmitting(true);
    try {
      let attrs: Record<string, unknown> | undefined;
      if (formAttributes.trim()) {
        try {
          attrs = JSON.parse(formAttributes);
        } catch {
          setFormError("Attributes must be valid JSON");
          setSubmitting(false);
          return;
        }
      }
      await api.post("/materials", {
        name: formName.trim(),
        code: formCode.trim() || undefined,
        unit: formUnit.trim() || undefined,
        minStockLevel: formMinStock ? Number(formMinStock) : undefined,
        attributes: attrs,
      });
      setShowForm(false);
      setSuccess("Material created!");
      await fetchMaterials();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create material");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Materials</h1>
        {user?.role === "admin" && (
          <button
            onClick={openCreateModal}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            + Add Material
          </button>
        )}
      </div>

      {success && (
        <div className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-gray-500">Loading materials…</p>
      ) : materials.length === 0 ? (
        <p className="text-gray-500">No materials yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 font-medium">Current Stock</th>
                <th className="px-4 py-3 font-medium">Min Stock Level</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{m.name}</td>
                  <td className="px-4 py-3 text-gray-600">{m.code || "—"}</td>
                  <td className="px-4 py-3 text-gray-600">{m.unit || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`font-medium ${Number(m.current_stock) <= (m.min_stock_level ?? 0) ? "text-red-600" : "text-gray-800"}`}>
                      {m.current_stock}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{m.min_stock_level ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/materials/${m.id}`}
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
            <h2 className="mb-4 text-lg font-bold text-gray-800">Add Material</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text" required value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Aluminum 6061"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Code</label>
                  <input
                    type="text" value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="AL6061"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Unit</label>
                  <input
                    type="text" value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="kg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Min Stock Level</label>
                  <input
                    type="number" min={0} value={formMinStock}
                    onChange={(e) => setFormMinStock(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                    placeholder="0"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Attributes <span className="text-gray-400">(JSON, optional)</span>
                </label>
                <textarea
                  rows={3} value={formAttributes}
                  onChange={(e) => setFormAttributes(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder='{"grade": "T6", "diameter": 50}'
                />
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
