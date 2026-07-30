import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Step {
  id: string;
  sequence_number: number;
  name: string;
  description: string | null;
  is_optional: boolean;
  configuration: Record<string, unknown>;
}

interface Process {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  steps: Step[];
}

export default function ProcessDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [process, setProcess] = useState<Process | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function fetchProcess() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/processes/${id}`);
      setProcess(data);
    } catch {
      setError("Failed to load process");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) fetchProcess();
  }, [id]);

  async function handleDelete() {
    if (!window.confirm("Delete this process? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api.delete(`/processes/${id}`);
      navigate("/processes", { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete process");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className="text-gray-500">Loading process details…</p>;
  }

  if (error) {
    return (
      <div>
        <p className="mb-4 text-red-600">{error}</p>
        <button
          onClick={() => navigate("/processes")}
          className="rounded-md bg-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300"
        >
          ← Back to Processes
        </button>
      </div>
    );
  }

  if (!process) return null;

  return (
    <div>
      <button
        onClick={() => navigate("/processes")}
        className="mb-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
      >
        ← Back to Processes
      </button>

      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{process.name}</h1>
          {process.description && (
            <p className="mt-1 text-gray-500">{process.description}</p>
          )}
        </div>
        {user?.role === "admin" && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete Process"}
          </button>
        )}
      </div>

      <div className="rounded-lg bg-white shadow-sm">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Steps ({process.steps.length})
          </h2>
        </div>
        {process.steps.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No steps defined for this process.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-6 py-3 font-medium">#</th>
                  <th className="px-6 py-3 font-medium">Step Name</th>
                  <th className="px-6 py-3 font-medium">Optional</th>
                  <th className="px-6 py-3 font-medium">Configuration</th>
                </tr>
              </thead>
              <tbody>
                {process.steps.map((step) => (
                  <tr key={step.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-6 py-4 text-gray-400">
                      {step.sequence_number}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-800">
                      {step.name}
                      {step.description && (
                        <p className="mt-0.5 text-xs text-gray-400">
                          {step.description}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {step.is_optional ? "Yes" : "No"}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">
                      {step.configuration &&
                      Object.keys(step.configuration).length > 0
                        ? JSON.stringify(step.configuration)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
