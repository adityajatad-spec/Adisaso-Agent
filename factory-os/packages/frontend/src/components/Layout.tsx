import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Bot,
  CalendarCheck,
  ClipboardList,
  Clock,
  Factory,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorPlay,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
  Users,
  Wrench,
  Workflow,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { cn } from "../lib/cn";

const navLinks = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { to: "/andon", label: "Andon", icon: MonitorPlay, adminOnly: false },
  { to: "/processes", label: "Processes", icon: Workflow, adminOnly: false },
  { to: "/work-orders", label: "Work Orders", icon: ClipboardList, adminOnly: false },
  { to: "/materials", label: "Materials", icon: Package, adminOnly: false },
  { to: "/assets", label: "Assets", icon: Wrench, adminOnly: false },
  { to: "/tools", label: "Tools", icon: Hammer, adminOnly: false },
  { to: "/employees", label: "Employees", icon: Users, adminOnly: true },
  { to: "/shifts", label: "Shifts", icon: Clock, adminOnly: true },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, adminOnly: false },
  { to: "/onboarding", label: "Onboarding", icon: Bot, adminOnly: true },
];

function pageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/andon") return "Andon Board";
  if (pathname === "/processes") return "Processes";
  if (pathname.startsWith("/processes/")) return "Process Details";
  if (pathname === "/work-orders") return "Work Orders";
  if (pathname.startsWith("/work-orders/")) return "Work Order Details";
  if (pathname.startsWith("/non-conformances/")) return "Non-Conformance";
  if (pathname === "/materials") return "Materials";
  if (pathname.startsWith("/materials/")) return "Material Details";
  if (pathname === "/assets") return "Assets";
  if (pathname.startsWith("/assets/")) return "Asset Details";
  if (pathname === "/tools") return "Tools & Equipment";
  if (pathname === "/employees") return "Employees";
  if (pathname.startsWith("/employees/")) return "Employee Details";
  if (pathname === "/shifts") return "Shifts";
  if (pathname === "/attendance") return "Attendance";
  if (pathname === "/onboarding") return "AI Onboarding";
  return "FactoryOS";
}

function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Layout() {
  const { user, tenant, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [userMenuOpen]);

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  const visibleLinks = navLinks.filter((l) => !l.adminOnly || user?.role === "admin");

  const sidebarContent = (
    <>
      <div className={cn("flex h-14 items-center gap-2.5 border-b border-slate-800 px-4", collapsed && "justify-center px-2")}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
          <Factory className="h-4 w-4" aria-hidden />
        </div>
        {!collapsed && (
          <span className="truncate text-[15px] font-bold tracking-tight text-white">FactoryOS</span>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === "/dashboard"}
            title={collapsed ? link.label : undefined}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
                collapsed ? "justify-center px-2.5 py-2.5" : "px-3 py-2.5",
                isActive
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white",
              )
            }
          >
            <link.icon className={cn("shrink-0", collapsed ? "h-5 w-5" : "h-[18px] w-[18px]")} aria-hidden />
            {!collapsed && <span className="truncate">{link.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-3">
        {!collapsed ? (
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {initials(user?.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
              <p className="truncate text-xs capitalize text-slate-400">{user?.role ?? "user"}</p>
            </div>
          </div>
        ) : (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white"
            title={user?.fullName ?? "User"}
          >
            {initials(user?.fullName)}
          </div>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className={cn(
            "mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
            collapsed && "justify-center px-2.5",
          )}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" aria-hidden />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-800 bg-slate-900 transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-60",
        )}
      >
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm md:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-slate-800 bg-slate-900 transition-transform duration-200 md:hidden",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {sidebarContent}
      </aside>

      <div className={cn("flex min-w-0 flex-1 flex-col transition-[margin] duration-200 md:ml-0", collapsed ? "md:ml-16" : "md:ml-60")}>
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 md:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900">
              {pageTitle(location.pathname)}
            </h1>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <button
              className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" aria-hidden />
            </button>
            {tenant && (
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 sm:inline-flex">
                {tenant}
              </span>
            )}
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                aria-label="User menu"
                aria-expanded={userMenuOpen}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {initials(user?.fullName)}
                </div>
                <ChevronDown className={cn("hidden h-4 w-4 text-slate-400 transition-transform sm:block", userMenuOpen && "rotate-180")} aria-hidden />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-modal">
                  <div className="border-b border-slate-100 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                  <div className="p-1.5">
                    <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600">
                      <UserRound className="h-4 w-4 text-slate-400" aria-hidden />
                      <span className="capitalize">{user?.role ?? "user"}</span>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                    >
                      <LogOut className="h-4 w-4" aria-hidden />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
