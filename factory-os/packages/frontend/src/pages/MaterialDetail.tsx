import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Box, Layers, PackagePlus, ShieldAlert, Truck } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Tabs from "../components/ui/Tabs";
import Badge from "../components/ui/Badge";
import StatusBadge from "../components/ui/StatusBadge";
import Table, { type Column } from "../components/ui/Table";
import EmptyState from "../components/ui/EmptyState";
import { Field, Input } from "../components/ui/Input";
import { Skeleton, SkeletonText } from "../components/ui/Skeleton";
import { formatDate, lotStatus } from "../lib/statusMaps";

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

export default function MaterialDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [material, setMaterial] = useState<Material | null>(null);
  const [lots, setLots] = useState<Lot[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("lots");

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
      setIssues(data.filter((i: Issue) => lots.some((l) => l.id === i.lot_id)));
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

  const isAdmin = user?.role === "admin";
  const isLow = Number(material?.current_stock ?? 0) <= (material?.min_stock_level ?? 0);

  const lotColumns: Column<Lot>[] = [
    { header: "Lot #", accessor: (l) => <span className="font-medium text-slate-800">{l.lot_number}</span> },
    { header: "Supplier", accessor: (l) => <span className="text-slate-600">{l.supplier_name || "—"}</span>, hideOnMobile: true },
    { header: "Received", accessor: (l) => <span className="text-slate-600">{formatDate(l.received_date)}</span>, hideOnMobile: true },
    { header: "Qty Received", accessor: (l) => <span className="text-slate-800">{l.quantity_received}</span> },
    {
      header: "Qty Remaining",
      accessor: (l) => (
        <span className={Number(l.quantity_remaining) <= 0 ? "font-medium text-red-600" : "font-medium text-slate-800"}>
          {l.quantity_remaining}
        </span>
      ),
    },
    { header: "Status", accessor: (l) => <StatusBadge status={l.status} map={lotStatus} /> },
  ];

  const issueColumns: Column<Issue>[] = [
    { header: "Date", accessor: (i) => <span className="text-slate-600">{formatDate(i.issued_date)}</span> },
    { header: "Lot #", accessor: (i) => <span className="font-medium text-slate-800">{i.lot_number}</span> },
    { header: "Quantity", accessor: (i) => <span className="text-slate-800">{i.quantity}</span> },
    { header: "Issued By", accessor: (i) => <span className="text-slate-600">{i.issued_by_name}</span>, hideOnMobile: true },
    { header: "Notes", accessor: (i) => <span className="text-slate-500">{i.notes || "—"}</span>, hideOnMobile: true },
  ];

  if (loading && !material) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Card>
          <SkeletonText lines={3} />
        </Card>
        <Card>
          <SkeletonText lines={5} />
        </Card>
      </div>
    );
  }

  if (error && !material) {
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" aria-hidden />}
          title="Failed to load material"
          description={error}
          action={
            <Button variant="outline" onClick={() => navigate("/materials")} iconLeft={<ArrowLeft className="h-4 w-4" aria-hidden />}>
              Back to Materials
            </Button>
          }
        />
      </Card>
    );
  }

  if (!material) return null;

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <button
          onClick={() => navigate("/materials")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Materials
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setError("")}>
            Dismiss
          </Button>
        </div>
      )}

      <PageHeader
        title={material.name}
        subtitle={
          <>
            {material.code && <span className="font-mono text-xs">{material.code}</span>}
            {material.unit && <span className="ml-3">Unit: {material.unit}</span>}
          </>
        }
        actions={
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-slate-500">Current Stock</p>
              <p className={`text-2xl font-bold ${isLow ? "text-red-600" : "text-emerald-600"}`}>
                {material.current_stock} {material.unit || ""}
              </p>
              {material.min_stock_level !== null && (
                <p className="text-xs text-slate-400">Min: {material.min_stock_level}</p>
              )}
            </div>
            {isAdmin && (
              <Button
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
                iconLeft={<Truck className="h-4 w-4" aria-hidden />}
              >
                Receive Lot
              </Button>
            )}
          </div>
        }
      />

      {isLow && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Stock is at or below the minimum level ({material.min_stock_level}). Consider receiving a new lot.
        </div>
      )}

      {material.attributes && Object.keys(material.attributes).length > 0 && (
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Attributes</h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(material.attributes).map(([k, v]) => (
              <Badge key={k} variant="neutral">
                {k}: {String(v)}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: "lots", label: <span className="inline-flex items-center gap-1.5"><Layers className="h-4 w-4" aria-hidden />Lots ({lots.length})</span> },
          { value: "issues", label: <span className="inline-flex items-center gap-1.5"><PackagePlus className="h-4 w-4" aria-hidden />Issue History ({issues.length})</span> },
        ]}
      />

      {activeTab === "lots" && (
        <Card
          noPadding
          title="Received Lots"
          subtitle="Inventory lots for this material"
          action={
            isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowReceiveForm(true)} iconLeft={<Truck className="h-4 w-4" aria-hidden />}>
                Receive Lot
              </Button>
            )
          }
        >
          <Table
            columns={lotColumns}
            data={lots}
            rowKey={(l) => l.id}
            empty={
              <EmptyState
                icon={<Box className="h-5 w-5" aria-hidden />}
                title="No lots received"
                description={isAdmin ? "Receive the first lot for this material." : undefined}
              />
            }
          />
        </Card>
      )}

      {activeTab === "issues" && (
        <Card
          noPadding
          title="Issue History"
          subtitle="Material drawn from lots for production"
        >
          <Table
            columns={issueColumns}
            data={issues}
            rowKey={(i) => i.id}
            empty={
              <EmptyState
                icon={<PackagePlus className="h-5 w-5" aria-hidden />}
                title="No material issued"
                description="This material hasn't been issued to any work order yet."
              />
            }
          />
        </Card>
      )}

      <Modal
        open={showReceiveForm}
        onClose={() => setShowReceiveForm(false)}
        title={`Receive Lot — ${material.name}`}
        description="Register incoming material from a supplier"
      >
        <form onSubmit={handleReceiveLot} className="space-y-4">
          <Field label="Lot Number" htmlFor="lot-number" required>
            <Input id="lot-number" required value={recLotNumber} onChange={(e) => setRecLotNumber(e.target.value)} placeholder="LOT-2026-001" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Supplier" htmlFor="lot-supplier">
              <Input id="lot-supplier" value={recSupplier} onChange={(e) => setRecSupplier(e.target.value)} placeholder="Metals Inc" />
            </Field>
            <Field label="Quantity" htmlFor="lot-qty" required>
              <Input id="lot-qty" type="number" required min={0.01} step="any" value={recQuantity} onChange={(e) => setRecQuantity(e.target.value)} placeholder="500" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Test Certificate #" htmlFor="lot-cert">
              <Input id="lot-cert" value={recCertNumber} onChange={(e) => setRecCertNumber(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Cert URL" htmlFor="lot-cert-url">
              <Input id="lot-cert-url" type="url" value={recCertUrl} onChange={(e) => setRecCertUrl(e.target.value)} placeholder="https://…" />
            </Field>
          </div>
          <Field label="Notes" htmlFor="lot-notes">
            <Input id="lot-notes" value={recNotes} onChange={(e) => setRecNotes(e.target.value)} placeholder="Optional" />
          </Field>
          {recError && <p className="text-sm text-red-600">{recError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowReceiveForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={recSubmitting}>
              {recSubmitting ? "Receiving…" : "Receive Lot"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
