import { useEffect, useState } from "react";
import { Hammer, Plus, Search, Undo2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import StatusBadge from "../components/ui/StatusBadge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Select } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDate, toolStatus } from "../lib/statusMaps";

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

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function Tools() {
  const { user } = useAuth();
  const [tools, setTools] = useState<Tool[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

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

  const isAdmin = user?.role === "admin";

  async function fetchData() {
    setError("");
    setLoading(true);
    try {
      const [toolsRes, assetsRes] = await Promise.all([api.get("/tools"), api.get("/assets")]);
      setTools(toolsRes.data);
      setAssets(assetsRes.data);
    } catch {
      setError("Failed to load tools");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formName.trim()) {
      setFormError("Name is required");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/tools", {
        name: formName.trim(),
        toolType: formType.trim() || undefined,
        serialNumber: formSerial.trim() || undefined,
        totalLifeExpected: formLife ? Number(formLife) : undefined,
        calibrationDueDate: formCalDue || undefined,
      });
      setShowForm(false);
      setSuccess("Tool created!");
      await fetchData();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create tool");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIssue(toolId: string) {
    if (!issueAssetId) {
      setIssueError("Select an asset");
      return;
    }
    try {
      await api.patch(`/tools/${toolId}/issue`, { assetId: issueAssetId });
      setIssueToolId("");
      setIssueAssetId("");
      setSuccess("Tool issued!");
      await fetchData();
    } catch (err: any) {
      setIssueError(err?.response?.data?.error || "Failed to issue tool");
    }
  }

  async function handleReturn(toolId: string) {
    try {
      await api.patch(`/tools/${toolId}/return`);
      setSuccess("Tool returned!");
      await fetchData();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to return tool");
    }
  }

  const filtered = tools.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      (t.tool_type ?? "").toLowerCase().includes(q) ||
      (t.serial_number ?? "").toLowerCase().includes(q) ||
      (t.asset_name ?? "").toLowerCase().includes(q)
    );
  });

  const columns: Column<Tool>[] = [
    {
      header: "Name",
      accessor: (t) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Hammer className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <span className="font-medium text-slate-800">{t.name}</span>
            {t.tool_type && <span className="block text-xs text-slate-400">{t.tool_type}</span>}
          </div>
        </div>
      ),
    },
    {
      header: "Serial #",
      accessor: (t) => <span className="font-mono text-xs text-slate-500">{t.serial_number || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Location / Asset",
      accessor: (t) => <span className="text-slate-500">{t.asset_name || t.location || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Status",
      accessor: (t) => <StatusBadge status={titleCase(t.status)} map={toolStatus} />,
    },
    {
      header: "Calibration Due",
      accessor: (t) =>
        t.calibration_due_date ? (
          <span className={new Date(t.calibration_due_date) <= new Date() ? "font-medium text-red-600" : "text-slate-600"}>
            {formatDate(t.calibration_due_date)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
      hideOnMobile: true,
    },
    {
      header: "Life Used",
      accessor: (t) => <span className="text-slate-600">{t.total_life_expected ? `${t.total_life_used}/${t.total_life_expected}` : "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "",
      accessor: (t) => {
        if (isAdmin && t.status === "AVAILABLE") {
          return (
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setIssueToolId(t.id); setIssueAssetId(""); setIssueError(""); }}>
              Issue
            </Button>
          );
        }
        if (isAdmin && t.status === "IN_USE") {
          return (
            <Button size="sm" variant="outline" className="text-emerald-700" onClick={(e) => { e.stopPropagation(); handleReturn(t.id); }} iconLeft={<Undo2 className="h-3.5 w-3.5" aria-hidden />}>
              Return
            </Button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Tool Crib"
        subtitle="Consumable and reusable tools with calibration tracking"
        actions={
          isAdmin && (
            <Button
              onClick={() => {
                setFormName("");
                setFormType("");
                setFormSerial("");
                setFormLife("");
                setFormCalDue("");
                setFormError("");
                setShowForm(true);
              }}
              iconLeft={<Plus className="h-4 w-4" aria-hidden />}
            >
              Add Tool
            </Button>
          )
        }
      />

      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card noPadding>
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Hammer className="h-5 w-5" aria-hidden />}
            title={tools.length === 0 ? "No tools yet" : "No tools match your search"}
            description={tools.length === 0 ? "Add a tool to the crib to track issuance and calibration." : undefined}
            action={
              tools.length === 0 && isAdmin ? (
                <Button onClick={() => setShowForm(true)} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Add Tool
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {tools.length > 4 && (
              <div className="border-b border-slate-100 p-4">
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tools…"
                    className="pl-9"
                    aria-label="Search tools"
                  />
                </div>
              </div>
            )}
            <Table columns={columns} data={filtered} rowKey={(t) => t.id} />
          </>
        )}
      </Card>

      <Modal
        open={!!issueToolId}
        onClose={() => setIssueToolId("")}
        title="Issue Tool"
        description="Assign this tool to an asset"
      >
        <div className="space-y-4">
          <Field label="Assign to Asset" htmlFor="issue-asset" required>
            <Select id="issue-asset" value={issueAssetId} onChange={(e) => setIssueAssetId(e.target.value)}>
              <option value="">Select asset…</option>
              {assets.map((a: any) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          {issueError && <p className="text-sm text-red-600">{issueError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setIssueToolId("")}>
              Cancel
            </Button>
            <Button onClick={() => handleIssue(issueToolId)}>
              Issue
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Add Tool"
        description="Register a tool in the crib"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name" htmlFor="tool-name" required>
            <Input id="tool-name" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="End Mill 10mm" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="tool-type">
              <Input id="tool-type" value={formType} onChange={(e) => setFormType(e.target.value)} placeholder="End Mill" />
            </Field>
            <Field label="Serial #" htmlFor="tool-serial">
              <Input id="tool-serial" value={formSerial} onChange={(e) => setFormSerial(e.target.value)} placeholder="Optional" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Total Life Expected" htmlFor="tool-life">
              <Input id="tool-life" type="number" min={0} value={formLife} onChange={(e) => setFormLife(e.target.value)} placeholder="Hours" />
            </Field>
            <Field label="Calibration Due" htmlFor="tool-cal">
              <Input id="tool-cal" type="date" value={formCalDue} onChange={(e) => setFormCalDue(e.target.value)} />
            </Field>
          </div>
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? "Creating…" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
