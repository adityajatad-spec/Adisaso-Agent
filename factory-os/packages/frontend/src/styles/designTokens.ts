export const tokens = {
  color: {
    primary: "#4F46E5",
    primaryHover: "#4338CA",
    success: "#059669",
    danger: "#DC2626",
    warning: "#F59E0B",
    info: "#0EA5E9",
    sidebar: "#0F172A",
    sidebarHover: "#1E293B",
    background: "#F8FAFC",
    surface: "#FFFFFF",
    border: "#E2E8F0",
    textPrimary: "#0F172A",
    textSecondary: "#64748B",
    textMuted: "#94A3B8",
  },
  font: {
    sans: "'Inter', system-ui, -apple-system, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  spacing: {
    sidebar: "240px",
    sidebarCollapsed: "64px",
    topbar: "56px",
    content: "24px",
    card: "20px",
    section: "24px",
  },
  radius: {
    card: "0.75rem",
    modal: "1rem",
    button: "0.5rem",
    input: "0.5rem",
  },
  shadow: {
    card: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    modal: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
  },
} as const;

export const STATUS_STYLES: Record<string, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  danger: "bg-red-50 text-red-700 ring-red-600/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20",
  info: "bg-sky-50 text-sky-700 ring-sky-600/20",
  neutral: "bg-slate-100 text-slate-600 ring-slate-500/20",
  primary: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
};
