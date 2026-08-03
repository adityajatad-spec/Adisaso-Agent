import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Cpu, Plus, Search, TriangleAlert, Wrench } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import StatusBadge from "../components/ui/StatusBadge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { assetStatus } from "../lib/statusMaps";

interface Asset {
  id: string;
  name: string;
  asset_type: string | null;
  location: string | null;
  serial_number: string | null;
  status: string;
  overdue_maintenance_count: number;
}

function titleCase(status: string): string {
  return status.replace(/_/g, " ");
}

export default function Assets() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formSerial, setFormSerial] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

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

  useEffect(() => {
    fetchAssets();
  }, []);

  function openCreateModal() {
    setFormName("");
    setFormType("");
    setFormLocation("");
    setFormSerial("");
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
      await api.post("/assets", {
        name: formName.trim(),
        assetType: formType.trim() || undefined,
        location: formLocation.trim() || undefined,
        serialNumber: formSerial.trim() || undefined,
      });
      setShowForm(false);
      setSuccess("Asset created!");
      await fetchAssets();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || "Failed to create asset");
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = assets.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      (a.asset_type ?? "").toLowerCase().includes(q) ||
      (a.location ?? "").toLowerCase().includes(q) ||
      (a.serial_number ?? "").toLowerCase().includes(q)
    );
  });

  const columns: Column<Asset>[] = [
    {
      header: "Name",
      accessor: (a) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Cpu className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <span className="font-medium text-slate-800">{a.name}</span>
            {a.asset_type && <span className="block text-xs text-slate-400">{a.asset_type}</span>}
          </div>
        </div>
      ),
    },
    {
      header: "Location",
      accessor: (a) => <span className="text-slate-500">{a.location || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Serial #",
      accessor: (a) => <span className="font-mono text-xs text-slate-500">{a.serial_number || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Status",
      accessor: (a) => <StatusBadge status={titleCase(a.status)} map={assetStatus} />,
    },
    {
      header: "Overdue PMs",
      accessor: (a) =>
        a.overdue_maintenance_count > 0 ? (
          <span className="inline-flex items-center gap-1 font-medium text-red-600">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
            {a.overdue_maintenance_count}
          </span>
        ) : (
          <span className="text-slate-400">0</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Assets"
        subtitle="Machines and equipment on the floor"
        actions={
          isAdmin && (
            <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Add Asset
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
            icon={<Wrench className="h-5 w-5" aria-hidden />}
            title={assets.length === 0 ? "No assets yet" : "No assets match your search"}
            description={assets.length === 0 ? "Register a machine or piece of equipment to track maintenance." : undefined}
            action={
              assets.length === 0 && isAdmin ? (
                <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Add Asset
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {assets.length > 4 && (
              <div className="border-b border-slate-100 p-4">
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search assets…"
                    className="pl-9"
                    aria-label="Search assets"
                  />
                </div>
              </div>
            )}
            <Table columns={columns} data={filtered} rowKey={(a) => a.id} onRowClick={(a) => navigate(`/assets/${a.id}`)} />
          </>
        )}
      </Card>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Add Asset"
        description="Register a machine or equipment item"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name" htmlFor="asset-name" required>
            <Input id="asset-name" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="CNC-01" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="asset-type">
              <Input id="asset-type" value={formType} onChange={(e) => setFormType(e.target.value)} placeholder="CNC Mill" />
            </Field>
            <Field label="Serial #" htmlFor="asset-serial">
              <Input id="asset-serial" value={formSerial} onChange={(e) => setFormSerial(e.target.value)} placeholder="SN-001" />
            </Field>
          </div>
          <Field label="Location" htmlFor="asset-location">
            <Input id="asset-location" value={formLocation} onChange={(e) => setFormLocation(e.target.value)} placeholder="Building A, Floor 1" />
          </Field>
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
