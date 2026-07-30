import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface ProcessStep {
  sequenceNumber: number;
  name: string;
}

interface Process {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export default function Processes() {
  const { user } = useAuth();
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formSteps, setFormSteps] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchProcesses() {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const { data } = await api.get("/processes");
      setProcesses(data);
    } catch {
      setError("Failed to load processes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProcesses();
  }, []);

  async function handleDeleteProcess(id: string) {
    if (!window.confirm("Delete this process? This cannot be undone.")) return;
    try {
      await api.delete(`/processes/${id}`);
      setProcesses((prev) => prev.filter((p) => p.id !== id));
      setSuccess("Process deleted.");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete process");
    }
  }

  function parseSteps(raw: string): ProcessStep[] | null {
    if (!raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      for (const item of parsed) {
        if (
          typeof item !== "object" ||
          item === null ||
          typeof item.sequenceNumber !== "number" ||
          typeof item.name !== "string" ||
          !item.name.trim()
        ) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Name is required");
      return;
    }

    const parsedSteps = parseSteps(formSteps);
    if (parsedSteps === null) {
      setFormError(
        'Steps must be a valid JSON array. Example:\n[{"sequenceNumber":1,"name":"Step 1"}]',
      );
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/processes", {
        name: formName.trim(),
        description: formDesc.trim() || undefined,
        steps: parsedSteps,
      });
      setShowForm(false);
      setFormName("");
      setFormDesc("");
      setFormSteps("");
      setSuccess("Process created successfully!");
      await fetchProcesses();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create process");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Processes</h1>
        {user?.role === "admin" && (
          <button
            onClick={() => setShowForm(true)}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            + Create Process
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
            onClick={fetchProcesses}
            className="ml-auto rounded bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500">Loading processes…</p>
      ) : processes.length === 0 ? (
        <p className="text-gray-500">
          No processes defined yet. Create one to get started.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {processes.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-800">
                    {p.name}
                  </h3>
                  {p.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                      {p.description}
                    </p>
                  )}
                </div>
                {user?.role === "admin" && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      handleDeleteProcess(p.id);
                    }}
                    className="ml-2 rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete process"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
              <Link
                to={`/processes/${p.id}`}
                className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-800"
              >
                View Details →
              </Link>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-bold text-gray-800">Create Process</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="CNC Machining"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Optional description"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Steps{" "}
                  <span className="text-xs text-gray-400">(JSON array, optional)</span>
                </label>
                <textarea
                  rows={4}
                  value={formSteps}
                  onChange={(e) => setFormSteps(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                  placeholder='[{"sequenceNumber":1,"name":"Material Issue"},{"sequenceNumber":2,"name":"CNC Milling"}]'
                />
              </div>
              {formError && <p className="whitespace-pre text-sm text-red-600">{formError}</p>}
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
