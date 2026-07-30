import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: "🏠" },
  { to: "/andon", label: "Andon", icon: "📺" },
  { to: "/processes", label: "Processes", icon: "⚙️" },
  { to: "/work-orders", label: "Work Orders", icon: "📋" },
  { to: "/materials", label: "Materials", icon: "📦" },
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
  return "FactoryOS";
}

export default function Layout() {
  const { user, tenant, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-gray-900 text-white transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-gray-700 px-4">
          <span className="text-xl">🏭</span>
          <span className="text-lg font-bold">FactoryOS</span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/dashboard"}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-4 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-gray-700 text-white"
                    : "text-gray-300 hover:bg-gray-800 hover:text-white"
                }`
              }
            >
              <span>{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gray-700 px-4 py-4 text-xs text-gray-500">
          v0.1.0
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-white px-4 shadow-sm md:px-6">
          <button
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 md:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Toggle sidebar"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <span className="hidden text-lg font-semibold text-gray-800 md:inline">
            {pageTitle(location.pathname)}
          </span>

          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-gray-500 md:inline">
              {tenant}
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-gray-700">{user?.fullName}</span>
            <button
              onClick={handleLogout}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
