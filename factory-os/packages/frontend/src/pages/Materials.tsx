import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Layers, Package, Plus, Search } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";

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
  const navigate = useNavigate();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");

  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formUnit, setFormUnit] = useState("");
  const [formMinStock, setFormMinStock] = useState("");
  const [formAttributes, setFormAttributes] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = user?.role === "admin";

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

  const filtered = materials.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.code ?? "").toLowerCase().includes(q)
    );
  });

  const columns: Column<Material>[] = [
    {
      header: "Name",
      accessor: (m) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Box className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <span className="font-medium text-slate-800">{m.name}</span>
            {m.code && <span className="block text-xs text-slate-400">{m.code}</span>}
          </div>
        </div>
      ),
    },
    {
      header: "Unit",
      accessor: (m) => <span className="text-slate-500">{m.unit || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Stock",
      accessor: (m) => {
        const low = Number(m.current_stock) <= (m.min_stock_level ?? 0);
        return (
          <div className="flex items-center gap-2">
            <span className={low ? "font-semibold text-red-600" : "font-semibold text-slate-800"}>
              {m.current_stock}
            </span>
            {low && <Badge variant="danger" size="sm">Low</Badge>}
          </div>
        );
      },
    },
    {
      header: "Min Stock Level",
      accessor: (m) => <span className="text-slate-500">{m.min_stock_level ?? "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Lots",
      accessor: (m) => (
        <span className="inline-flex items-center gap-1 text-slate-500">
          <Layers className="h-3.5 w-3.5" aria-hidden />
          View
        </span>
      ),
      hideOnMobile: true,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Materials"
        subtitle="Raw materials and their current inventory levels"
        actions={
          isAdmin && (
            <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
              Add Material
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
            icon={<Package className="h-5 w-5" aria-hidden />}
            title={materials.length === 0 ? "No materials yet" : "No materials match your search"}
            description={materials.length === 0 ? "Add a material to start tracking inventory." : undefined}
            action={
              materials.length === 0 && isAdmin ? (
                <Button onClick={openCreateModal} iconLeft={<Plus className="h-4 w-4" aria-hidden />}>
                  Add Material
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {materials.length > 4 && (
              <div className="border-b border-slate-100 p-4">
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search materials…"
                    className="pl-9"
                    aria-label="Search materials"
                  />
                </div>
              </div>
            )}
            <Table
              columns={columns}
              data={filtered}
              rowKey={(m) => m.id}
              onRowClick={(m) => navigate(`/materials/${m.id}`)}
            />
          </>
        )}
      </Card>

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Add Material"
        description="Register a raw material in inventory"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Name" htmlFor="mat-name" required>
            <Input id="mat-name" required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Aluminum 6061" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" htmlFor="mat-code">
              <Input id="mat-code" value={formCode} onChange={(e) => setFormCode(e.target.value)} placeholder="AL6061" />
            </Field>
            <Field label="Unit" htmlFor="mat-unit">
              <Input id="mat-unit" value={formUnit} onChange={(e) => setFormUnit(e.target.value)} placeholder="kg" />
            </Field>
          </div>
          <Field label="Min Stock Level" htmlFor="mat-min">
            <Input id="mat-min" type="number" min={0} value={formMinStock} onChange={(e) => setFormMinStock(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Attributes" htmlFor="mat-attrs" help="Optional JSON">
            <Textarea
              id="mat-attrs"
              rows={3}
              value={formAttributes}
              onChange={(e) => setFormAttributes(e.target.value)}
              className="font-mono text-xs"
              placeholder='{"grade": "T6", "diameter": 50}'
            />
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
