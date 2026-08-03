import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ClipboardList,
  Clock,
  FlaskConical,
  Gauge,
  Sparkles,
  TriangleAlert,
  Users,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import Card from "../components/ui/Card";
import Table, { type Column } from "../components/ui/Table";
import ProgressBar from "../components/ui/ProgressBar";
import Badge from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDate, priorityStatus } from "../lib/statusMaps";
import { cn } from "../lib/cn";

interface KpiData {
  activeWorkOrders: number;
  completedToday: number;
  productionVsPlan: { produced: number; ordered: number; percentage: number };
  qualityYield: { totalGood: number; totalReject: number; yieldPercentage: number };
  downtimeToday: { totalMinutes: number; eventCount: number };
  activeDowntimes: { machine_name: string; reason: string | null; started_at: string }[];
}

interface MaintenanceKpis {
  overdueCount: number;
  activeCount: number;
}

interface WorkforceSummary {
  date: string;
  scheduledCount: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
}

interface AndonItem {
  orderNumber: string;
  partNumber: string | null;
  currentStep: { stepName: string; status: string; operatorName: string | null } | null;
  progress: { produced: number; ordered: number; percentage: number };
  priority: string;
}

const defaultKpi: KpiData = {
  activeWorkOrders: 0,
  completedToday: 0,
  productionVsPlan: { produced: 0, ordered: 0, percentage: 0 },
  qualityYield: { totalGood: 0, totalReject: 0, yieldPercentage: 100 },
  downtimeToday: { totalMinutes: 0, eventCount: 0 },
  activeDowntimes: [],
};

const stepBadge: Record<string, "neutral" | "primary" | "success" | "warning"> = {
  PENDING: "neutral",
  IN_PROGRESS: "primary",
  COMPLETED: "success",
};

function KpiCard({
  label,
  value,
  sub,
  icon,
  accent = "indigo",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ReactNode;
  accent?: "indigo" | "sky" | "emerald" | "amber" | "red";
}) {
  const accents = {
    indigo: "bg-indigo-50 text-indigo-600",
    sky: "bg-sky-50 text-sky-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-slate-500">{label}</p>
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", accents[accent])}>
          {icon}
        </div>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { user, tenant } = useAuth();
  const [kpi, setKpi] = useState<KpiData>(defaultKpi);
  const [andon, setAndon] = useState<AndonItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceKpis>({ overdueCount: 0, activeCount: 0 });
  const [workforce, setWorkforce] = useState<WorkforceSummary>({
    date: "",
    scheduledCount: 0,
    presentCount: 0,
    lateCount: 0,
    absentCount: 0,
  });
  const [onboarded, setOnboarded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      setError("");
      setLoading(true);
      try {
        const [kpiRes, andonRes, overdueRes, activeRes, workforceRes] = await Promise.all([
          api.get("/analytics/kpi"),
          api.get("/analytics/andon"),
          api.get("/maintenance/overdue"),
          api.get("/maintenance/active-count"),
          api.get("/attendance/summary"),
        ]);
        setKpi(kpiRes.data);
        setAndon(andonRes.data);
        setMaintenance({
          overdueCount: overdueRes.data.length,
          activeCount: activeRes.data.count,
        });
        setWorkforce(workforceRes.data);
      } catch {
        setError("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
      api
        .get("/onboarding/status")
        .then(({ data }) => setOnboarded(data.onboarded === true))
        .catch(() => {});
    }
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  function qualityColor(pct: number): string {
    if (pct >= 95) return "text-emerald-600";
    if (pct >= 90) return "text-amber-500";
    return "text-red-600";
  }

  const andonColumns: Column<AndonItem>[] = [
    { header: "Order #", accessor: (w) => <span className="font-medium text-slate-800">{w.orderNumber}</span> },
    { header: "Part #", accessor: (w) => <span className="text-slate-500">{w.partNumber || "—"}</span>, hideOnMobile: true },
    {
      header: "Current Step",
      accessor: (w) =>
        w.currentStep ? (
          <Badge variant={stepBadge[w.currentStep.status] ?? "neutral"}>{w.currentStep.stepName}</Badge>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      header: "Operator",
      accessor: (w) => <span className="text-slate-500">{w.currentStep?.operatorName || "—"}</span>,
      hideOnMobile: true,
    },
    {
      header: "Progress",
      accessor: (w) => (
        <div className="flex w-32 items-center gap-2">
          <div className="flex-1">
            <ProgressBar value={w.progress.percentage} size="sm" />
          </div>
          <span className="shrink-0 text-xs text-slate-500">{w.progress.percentage}%</span>
        </div>
      ),
    },
    {
      header: "Priority",
      accessor: (w) => <Badge variant={priorityStatus[w.priority] ?? "neutral"} size="sm">{w.priority}</Badge>,
    },
  ];

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Welcome back, {user?.fullName?.split(" ")[0]}!
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {tenant} · <span className="capitalize">{user?.role}</span> overview for today
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {user?.role === "admin" && !onboarded && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
              <Sparkles className="h-4 w-4" aria-hidden />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-800">Finish setting up your factory</p>
              <p className="mt-0.5 text-sm text-amber-700">
                Use the AI onboarding chat to configure processes, materials, machines, shifts, and users.
              </p>
            </div>
          </div>
          <Link
            to="/onboarding"
            className="shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            Start Setup
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Work Orders"
          value={kpi.activeWorkOrders}
          sub={`${kpi.completedToday} completed today`}
          icon={<ClipboardList className="h-4 w-4" aria-hidden />}
          accent="indigo"
        />
        <KpiCard
          label="Production vs Plan"
          value={`${kpi.productionVsPlan.percentage}%`}
          sub={`${kpi.productionVsPlan.produced} / ${kpi.productionVsPlan.ordered} units`}
          icon={<Gauge className="h-4 w-4" aria-hidden />}
          accent="sky"
        />
        <KpiCard
          label="Quality Yield"
          value={<span className={qualityColor(kpi.qualityYield.yieldPercentage)}>{kpi.qualityYield.yieldPercentage}%</span>}
          sub={`${kpi.qualityYield.totalGood} good · ${kpi.qualityYield.totalReject} reject`}
          icon={<FlaskConical className="h-4 w-4" aria-hidden />}
          accent="emerald"
        />
        <KpiCard
          label="Downtime Today"
          value={`${kpi.downtimeToday.totalMinutes}m`}
          sub={`${kpi.downtimeToday.eventCount} event${kpi.downtimeToday.eventCount !== 1 ? "s" : ""}`}
          icon={<Clock className="h-4 w-4" aria-hidden />}
          accent="amber"
        />
        <KpiCard
          label="Overdue PMs"
          value={<span className={maintenance.overdueCount > 0 ? "text-red-600" : "text-emerald-600"}>{maintenance.overdueCount}</span>}
          sub="Past-due maintenance"
          icon={<TriangleAlert className="h-4 w-4" aria-hidden />}
          accent={maintenance.overdueCount > 0 ? "red" : "emerald"}
        />
        <KpiCard
          label="Active Maintenance"
          value={maintenance.activeCount}
          sub="Jobs in progress"
          icon={<Wrench className="h-4 w-4" aria-hidden />}
          accent="indigo"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Users className="h-4 w-4 text-indigo-600" aria-hidden />
            <div className="flex-1">
              <h2 className="text-sm font-semibold text-slate-900">Workforce</h2>
              <p className="text-xs text-slate-500">
                {workforce.date ? formatDate(workforce.date) : "Today"}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div>
              <p className="text-xs text-slate-500">Scheduled</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">{workforce.scheduledCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Present</p>
              <p className="mt-0.5 text-2xl font-bold text-emerald-600">{workforce.presentCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Late</p>
              <p className="mt-0.5 text-2xl font-bold text-amber-500">{workforce.lateCount}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Absent</p>
              <p className="mt-0.5 text-2xl font-bold text-red-600">{workforce.absentCount}</p>
            </div>
          </div>
        </Card>

        <Card
          className="lg:col-span-2"
          noPadding
          title={`Active Work Orders (${andon.length})`}
          subtitle="Live floor status"
          action={
            <Link
              to="/andon"
              className="text-sm font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
            >
              View full Andon
            </Link>
          }
        >
          <Table
            columns={andonColumns}
            data={andon.slice(0, 5)}
            rowKey={(w) => w.orderNumber}
            empty={<p className="text-center text-sm text-slate-400">No active work orders.</p>}
          />
        </Card>
      </div>
    </div>
  );
}
