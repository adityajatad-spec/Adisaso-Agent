import { useEffect, useState } from "react";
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

const priorityColors: Record<string, string> = {
  URGENT: "bg-red-500 text-white",
  HIGH: "bg-orange-500 text-white",
  NORMAL: "bg-blue-500 text-white",
  LOW: "bg-gray-400 text-white",
};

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
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <p className="text-2xl text-red-400">{error}</p>
      </div>
    );
  }

  if (!kpi) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <p className="text-2xl text-gray-400">Loading Andon…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 p-6 text-white">
      {/* Active Downtime Banner */}
      {kpi.activeDowntimes.length > 0 && (
        <div className="mb-6 overflow-hidden rounded-lg bg-red-600 px-6 py-4">
          <div className="animate-pulse text-2xl font-bold">
            {kpi.activeDowntimes.map((d, i) => (
              <span key={i}>
                ⚠ {d.machine_name} — {d.reason || "Downtime"} (since {new Date(d.started_at).toLocaleTimeString()})
                {i < kpi.activeDowntimes.length - 1 ? "  |  " : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* KPI Summary */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg bg-gray-800 p-4">
          <p className="text-sm text-gray-400">Active Orders</p>
          <p className="text-4xl font-bold text-indigo-400">{kpi.activeWorkOrders}</p>
        </div>
        <div className="rounded-lg bg-gray-800 p-4">
          <p className="text-sm text-gray-400">Production</p>
          <p className="text-4xl font-bold text-blue-400">{kpi.productionVsPlan.percentage}%</p>
          <p className="text-xs text-gray-500">
            {kpi.productionVsPlan.produced}/{kpi.productionVsPlan.ordered}
          </p>
        </div>
        <div className="rounded-lg bg-gray-800 p-4">
          <p className="text-sm text-gray-400">Quality Yield</p>
          <p className="text-4xl font-bold text-emerald-400">{kpi.qualityYield.yieldPercentage}%</p>
        </div>
        <div className="rounded-lg bg-gray-800 p-4">
          <p className="text-sm text-gray-400">Downtime Today</p>
          <p className="text-4xl font-bold text-orange-400">{kpi.downtimeToday.totalMinutes}m</p>
        </div>
      </div>

      {/* Andon Board */}
      {andon.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <p className="text-3xl text-gray-500">No active work orders</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {andon.map((wo) => (
            <div
              key={wo.orderNumber}
              className="rounded-lg bg-gray-800 p-6 shadow-lg"
            >
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <p className="text-2xl font-bold text-white">{wo.orderNumber}</p>
                  <p className="text-lg text-gray-400">{wo.partNumber || "No part"}</p>
                </div>
                <span
                  className={`rounded-md px-3 py-1 text-sm font-bold ${priorityColors[wo.priority] || "bg-gray-500 text-white"}`}
                >
                  {wo.priority}
                </span>
              </div>

              <div className="mb-3 text-lg text-gray-300">
                {wo.currentStep ? (
                  <p>
                    <span className="text-gray-500">Step: </span>
                    {wo.currentStep.stepName}
                    {wo.currentStep.operatorName && (
                      <span className="ml-2 text-gray-500">
                        — {wo.currentStep.operatorName}
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="text-gray-500">No step assigned</p>
                )}
              </div>

              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-gray-400">
                    {wo.progress.produced} / {wo.progress.ordered}
                  </span>
                  <span className="font-bold text-white">{wo.progress.percentage}%</span>
                </div>
                <div className="h-4 w-full rounded-full bg-gray-700">
                  <div
                    className="h-4 rounded-full bg-indigo-500 transition-all"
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
