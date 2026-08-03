import { useEffect, useState } from "react";
import { CalendarDays, LogIn, LogOut, UserRound } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Table, { type Column } from "../components/ui/Table";
import StatusBadge from "../components/ui/StatusBadge";
import EmptyState from "../components/ui/EmptyState";
import { Input } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { attendanceStatus } from "../lib/statusMaps";

interface AttendanceRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string | null;
  shift_name: string | null;
  check_in: string | null;
  check_out: string | null;
  status: string;
  notes: string | null;
}

export default function Attendance() {
  const { user } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  async function fetchAttendance() {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get(`/attendance?date=${date}`);
      setRecords(data);
    } catch {
      setError("Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAttendance();
  }, [date]);

  async function handleCheckIn() {
    setBusy(true);
    setSuccess("");
    setError("");
    try {
      await api.post("/attendance/check-in");
      setSuccess("Checked in successfully");
      await fetchAttendance();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to check in");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    setBusy(true);
    setSuccess("");
    setError("");
    try {
      await api.post("/attendance/check-out");
      setSuccess("Checked out successfully");
      await fetchAttendance();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to check out");
    } finally {
      setBusy(false);
    }
  }

  const isAdmin = user?.role === "admin";

  const columns: Column<AttendanceRecord>[] = [
    {
      header: "Employee",
      accessor: (r) => (
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <UserRound className="h-4 w-4" aria-hidden />
          </span>
          <span className="font-medium text-slate-800">{r.employee_name}</span>
        </div>
      ),
    },
    {
      header: "Code",
      accessor: (r) => <span className="font-mono text-slate-600">{r.employee_code || "—"}</span>,
      hideOnMobile: true,
    },
    { header: "Shift", accessor: (r) => <span className="text-slate-600">{r.shift_name || "—"}</span> },
    {
      header: "Check In",
      accessor: (r) => (
        <span className="text-slate-600">{r.check_in ? new Date(r.check_in).toLocaleTimeString() : "—"}</span>
      ),
      hideOnMobile: true,
    },
    {
      header: "Check Out",
      accessor: (r) => (
        <span className="text-slate-600">
          {r.check_out ? new Date(r.check_out).toLocaleTimeString() : <span className="text-slate-400">in progress</span>}
        </span>
      ),
      hideOnMobile: true,
    },
    { header: "Status", accessor: (r) => <StatusBadge status={r.status.replace(/_/g, " ")} map={attendanceStatus} /> },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-48" />
        <Card noPadding>
          <Skeleton className="m-5 h-64 rounded-lg" />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        subtitle="Daily check-ins, check-outs and status"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <CalendarDays
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-[160px] pl-9"
                aria-label="Attendance date"
              />
            </div>
            {!isAdmin && (
              <>
                <Button
                  onClick={handleCheckIn}
                  loading={busy}
                  variant="secondary"
                  iconLeft={<LogIn className="h-4 w-4" aria-hidden />}
                >
                  Check In
                </Button>
                <Button
                  onClick={handleCheckOut}
                  loading={busy}
                  variant="outline"
                  iconLeft={<LogOut className="h-4 w-4" aria-hidden />}
                >
                  Check Out
                </Button>
              </>
            )}
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setError("")}>
            Dismiss
          </Button>
        </div>
      )}
      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => setSuccess("")}>
            Dismiss
          </Button>
        </div>
      )}

      <Card noPadding>
        <Table
          columns={columns}
          data={records}
          rowKey={(r) => r.id}
          empty={
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" aria-hidden />}
              title="No attendance records"
              description="There are no attendance records for this date."
            />
          }
        />
      </Card>
    </div>
  );
}
