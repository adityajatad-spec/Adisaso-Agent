import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";

interface KpiData {
  activeWorkOrders: number;
  completedToday: number;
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

const defaultKpi: KpiData = {
  activeWorkOrders: 0,
  completedToday: 0,
  productionVsPlan: { produced: 0, ordered: 0, percentage: 0 },
  qualityYield: { totalGood: 0, totalReject: 0, yieldPercentage: 100 },
  downtimeToday: { totalMinutes: 0, eventCount: 0 },
  activeDowntimes: [],
};

const priorityColors: Record<string, string> = {
  URGENT: "bg-red-100 text-red-700",
  HIGH: "bg-orange-100 text-orange-700",
  NORMAL: "bg-blue-100 text-blue-700",
  LOW: "bg-gray-100 text-gray-500",
};

const stepBadge: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
};

export default function Dashboard() {
  const { user, tenant } = useAuth();
  const [kpi, setKpi] = useState<KpiData>(defaultKpi);
  const [andon, setAndon] = useState<AndonItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      setError("");
      setLoading(true);
      try {
        const [kpiRes, andonRes] = await Promise.all([
          api.get("/analytics/kpi"),
          api.get("/analytics/andon"),
        ]);
        setKpi(kpiRes.data);
        setAndon(andonRes.data);
      } catch {
        setError("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  function qualityColor(pct: number): string {
    if (pct >= 95) return "text-emerald-600";
    if (pct >= 90) return "text-yellow-500";
    return "text-red-600";
  }

  if (loading) {
    return <p className="text-gray-500">Loading dashboard…</p>;
  }

  return (
    <div>
      <div className="mb-6 rounded-lg bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold text-gray-800">
          Welcome, {user?.fullName}!
        </h2>
        <p className="mt-1 text-gray-500">
          Tenant:{" "}
          <span className="font-medium text-gray-700">{tenant}</span>
          {" · "}Role:{" "}
          <span className="font-medium text-gray-700">{user?.role}</span>
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Active Work Orders</p>
          <p className="mt-1 text-3xl font-bold text-indigo-600">
            {kpi.activeWorkOrders}
          </p>
        </div>

        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Production vs Plan</p>
          <p className="mt-1 text-3xl font-bold text-blue-600">
            {kpi.productionVsPlan.percentage}%
          </p>
          <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
            <div
              className="h-2 rounded-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(kpi.productionVsPlan.percentage, 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-gray-400">
            {kpi.productionVsPlan.produced} / {kpi.productionVsPlan.ordered} units
          </p>
        </div>

        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Quality Yield (Today)</p>
          <p className={`mt-1 text-3xl font-bold ${qualityColor(kpi.qualityYield.yieldPercentage)}`}>
            {kpi.qualityYield.yieldPercentage}%
          </p>
          <p className="text-xs text-gray-400">
            {kpi.qualityYield.totalGood} good, {kpi.qualityYield.totalReject} reject
          </p>
        </div>

        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Downtime Today</p>
          <p className="mt-1 text-3xl font-bold text-orange-600">
            {kpi.downtimeToday.totalMinutes}m
          </p>
          <p className="text-xs text-gray-400">
            {kpi.downtimeToday.eventCount} event{kpi.downtimeToday.eventCount !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Active Work Orders (Mini Andon) */}
      <div className="rounded-lg bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Active Work Orders ({andon.length})
          </h2>
          {andon.length > 5 && (
            <Link
              to="/andon"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              View Full Andon →
            </Link>
          )}
        </div>
        {andon.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-gray-500">
            No active work orders.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="px-4 py-3 font-medium">Order #</th>
                  <th className="px-4 py-3 font-medium">Part #</th>
                  <th className="px-4 py-3 font-medium">Current Step</th>
                  <th className="px-4 py-3 font-medium">Operator</th>
                  <th className="px-4 py-3 font-medium">Progress</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                </tr>
              </thead>
              <tbody>
                {andon.slice(0, 5).map((wo) => (
                  <tr key={wo.orderNumber} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{wo.orderNumber}</td>
                    <td className="px-4 py-3 text-gray-600">{wo.partNumber || "—"}</td>
                    <td className="px-4 py-3">
                      {wo.currentStep ? (
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${stepBadge[wo.currentStep.status] || "bg-gray-100 text-gray-600"}`}>
                          {wo.currentStep.stepName}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {wo.currentStep?.operatorName || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 rounded-full bg-gray-200">
                          <div
                            className="h-2 rounded-full bg-indigo-600"
                            style={{ width: `${Math.min(wo.progress.percentage, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">{wo.progress.percentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${priorityColors[wo.priority] || "bg-gray-100 text-gray-700"}`}>
                        {wo.priority}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {andon.length === 0 && (
          <div className="border-t border-gray-100 px-6 py-3 text-right">
            <Link
              to="/andon"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              View Full Andon →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
