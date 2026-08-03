import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BadgePercent,
  Boxes,
  Clock,
  Gauge,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import api from "../lib/api";

interface KpiData {
  activeWorkOrders: number;
  productionVsPlan: { produced: number; ordered: number; percentage: number };
  qualityYield: { totalGood: number; totalReject: number; yieldPercentage: number };
  downtimeToday: { totalMinutes: number; eventCount: number };
  activeDowntimes: { machine_name: string; reason: string | null; started_at: string }[];
}

interface AndonItem {
  orderNumber: string;
  partNumber: string | null;
  currentStep: { stepName: string; status: string; operatorName: string | null } | null;
  progress: { produced: number; ordered: number; percentage: number };
  priority: string;
}

const priorityStyles: Record<string, string> = {
  URGENT: "bg-red-500/20 text-red-400 ring-red-500/40",
  HIGH: "bg-orange-500/20 text-orange-400 ring-orange-500/40",
  NORMAL: "bg-sky-500/20 text-sky-400 ring-sky-500/40",
  LOW: "bg-slate-500/20 text-slate-400 ring-slate-500/40",
};

function KpiCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <span className={accent}>{icon}</span>
        {label}
      </div>
      <p className={`mt-2 text-4xl font-bold tabular-nums ${accent}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Andon() {
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const [andon, setAndon] = useState<AndonItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      setError("");
      try {
        const [kpiRes, andonRes] = await Promise.all([
          api.get("/analytics/kpi"),
          api.get("/analytics/andon"),
        ]);
        setKpi(kpiRes.data);
        setAndon(andonRes.data);
      } catch {
        setError("Failed to load Andon data");
      }
    }
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center rounded-xl border border-red-500/30 bg-slate-950">
        <p className="flex items-center gap-2 text-lg text-red-400">
          <TriangleAlert className="h-5 w-5" aria-hidden />
          {error}
        </p>
      </div>
    );
  }

  if (!kpi) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center rounded-xl bg-slate-950">
        <p className="flex items-center gap-2 text-lg text-slate-500">
          <Activity className="h-5 w-5 animate-pulse" aria-hidden />
          Loading Andon board…
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full space-y-6 rounded-xl bg-slate-950 p-6 text-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
            <Gauge className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Andon Board</h1>
            <p className="text-sm text-slate-500">Live factory floor status · auto-refresh 30s</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 ring-1 ring-inset ring-emerald-500/30">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden />
          LIVE
        </span>
      </div>

      {kpi.activeDowntimes.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-red-600">
          <div className="flex items-center gap-3 px-5 py-4">
            <TriangleAlert className="h-5 w-5 shrink-0 animate-pulse" aria-hidden />
            <p className="animate-pulse text-sm font-semibold">
              {kpi.activeDowntimes.map((d, i) => (
                <span key={i}>
                  {d.machine_name} — {d.reason || "Downtime"} (since {new Date(d.started_at).toLocaleTimeString()})
                  {i < kpi.activeDowntimes.length - 1 ? <span className="mx-2 opacity-70">|</span> : null}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<Boxes className="h-4 w-4" aria-hidden />}
          label="Active Orders"
          value={String(kpi.activeWorkOrders)}
          accent="text-indigo-400"
        />
        <KpiCard
          icon={<Wrench className="h-4 w-4" aria-hidden />}
          label="Production vs Plan"
          value={`${kpi.productionVsPlan.percentage}%`}
          sub={`${kpi.productionVsPlan.produced} / ${kpi.productionVsPlan.ordered} units`}
          accent="text-sky-400"
        />
        <KpiCard
          icon={<BadgePercent className="h-4 w-4" aria-hidden />}
          label="Quality Yield"
          value={`${kpi.qualityYield.yieldPercentage}%`}
          accent="text-emerald-400"
        />
        <KpiCard
          icon={<Clock className="h-4 w-4" aria-hidden />}
          label="Downtime Today"
          value={`${kpi.downtimeToday.totalMinutes}m`}
          sub={`${kpi.downtimeToday.eventCount} events`}
          accent="text-orange-400"
        />
      </div>

      {andon.length === 0 ? (
        <div className="flex items-center justify-center py-24">
          <p className="flex items-center gap-2 text-2xl text-slate-600">
            <Boxes className="h-6 w-6" aria-hidden />
            No active work orders
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {andon.map((wo) => (
            <div key={wo.orderNumber} className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xl font-bold text-white">{wo.orderNumber}</p>
                  <p className="truncate text-sm text-slate-400">{wo.partNumber || "No part assigned"}</p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${
                    priorityStyles[wo.priority] || "bg-slate-500/20 text-slate-400 ring-slate-500/40"
                  }`}
                >
                  {wo.priority}
                </span>
              </div>

              <div className="mb-4 rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
                {wo.currentStep ? (
                  <span>
                    <span className="text-slate-500">Step: </span>
                    {wo.currentStep.stepName}
                    {wo.currentStep.operatorName && (
                      <span className="ml-2 text-slate-500">— {wo.currentStep.operatorName}</span>
                    )}
                  </span>
                ) : (
                  <span className="text-slate-500">No step assigned</span>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-slate-400 tabular-nums">
                    {wo.progress.produced} / {wo.progress.ordered}
                  </span>
                  <span className="font-bold tabular-nums text-white">{wo.progress.percentage}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                    style={{ width: `${Math.min(wo.progress.percentage, 100)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
