import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Boxes, Factory, Gauge, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Button from "../components/ui/Button";
import { Field, Input } from "../components/ui/Input";

type Mode = "signin" | "signup";

const features = [
  { icon: <Gauge className="h-4 w-4" aria-hidden />, title: "Andon & Live KPIs", text: "Real-time production, quality and downtime boards" },
  { icon: <Wrench className="h-4 w-4" aria-hidden />, title: "Processes & Work Orders", text: "Track routings, inspections and non-conformances" },
  { icon: <Boxes className="h-4 w-4" aria-hidden />, title: "Inventory & Assets", text: "Materials, lots, machines and tooling under control" },
  { icon: <Sparkles className="h-4 w-4" aria-hidden />, title: "AI Onboarding", text: "Configure your whole factory by chatting" },
];

export default function Login() {
  const { login, signup } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>("signin");
  const [tenantSubdomain, setTenantSubdomain] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "signin") {
        await login(tenantSubdomain, email, password);
      } else {
        await signup(tenantSubdomain, fullName, email, password);
      }
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.errors?.[0]?.msg ||
        "Something went wrong";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-slate-900 p-10 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(79,70,229,0.35), transparent 40%), radial-gradient(circle at 80% 70%, rgba(16,185,129,0.2), transparent 40%)",
          }}
          aria-hidden
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <Factory className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight text-white">FactoryOS</p>
            <p className="text-xs text-slate-400">Manufacturing Execution System</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Run your factory floor with clarity and control.
          </h1>
          <p className="mt-3 text-slate-400">
            One system for processes, work orders, inventory, assets, shifts and live Andon boards.
          </p>

          <ul className="mt-8 space-y-4">
            {features.map((f) => (
              <li key={f.title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-indigo-400 ring-1 ring-inset ring-slate-700">
                  {f.icon}
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{f.title}</p>
                  <p className="text-sm text-slate-400">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Multi-tenant · Role-based access · Secure by default
        </p>
      </div>

      <div className="flex w-full flex-col items-center justify-center px-4 py-10 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <Factory className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-xl font-semibold tracking-tight text-slate-900">FactoryOS</p>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {mode === "signin" ? "Welcome back" : "Create your workspace"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === "signin"
              ? "Sign in to your factory workspace."
              : "Set up a new tenant and become its first admin."}
          </p>

          <div className="mt-6 mb-6 flex rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                mode === "signin" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
              onClick={() => {
                setMode("signin");
                setError("");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                mode === "signup" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
              onClick={() => {
                setMode("signup");
                setError("");
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Tenant Subdomain" htmlFor="tenant" help="The subdomain you chose when creating your tenant">
              <Input
                id="tenant"
                type="text"
                required
                value={tenantSubdomain}
                onChange={(e) => setTenantSubdomain(e.target.value)}
                placeholder="acme"
                autoComplete="username"
              />
            </Field>

            {mode === "signup" && (
              <Field label="Full Name" htmlFor="fullName">
                <Input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="John Doe"
                  autoComplete="name"
                />
              </Field>
            )}

            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@acme.com"
                autoComplete="email"
              />
            </Field>

            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
            </Field>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              {submitting ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
