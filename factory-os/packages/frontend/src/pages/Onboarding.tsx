import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Factory,
  Package,
  Send,
  Sparkles,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import api from "../lib/api";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  action?: string;
  data?: any;
}

interface OnboardingStatus {
  processes: number;
  materials: number;
  assets: number;
  shifts: number;
  users: number;
  employees: number;
  onboarded: boolean;
}

const suggestions = [
  "I need a process called CNC Machining with steps Material Issue, CNC Milling, Deburring, Final Inspection",
  "Add material Aluminum 6061 with code AL6061, unit kg, quantity 500",
  "Register a CNC Mill machine called CNC-01 in Building A",
  "Create a shift called Morning Shift from 06:00 to 14:00",
  "Add user jane@demo.com named Jane as operator",
  "We're done, finish onboarding",
];

function ActionPanel({ action, data }: { action: string; data: any }) {
  if (!data) return null;

  if (action === "define_process") {
    const steps: string[] = Array.isArray(data.steps) ? data.steps : [];
    const process = data.process ?? {};
    return (
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
        <p className="font-semibold text-slate-800">{process.name ?? "Process"}</p>
        {steps.length > 0 && (
          <p className="mt-1 flex flex-wrap items-center gap-1 text-slate-500">
            {steps.map((s, i) => (
              <span key={s} className="inline-flex items-center">
                {i > 0 && <span className="mx-0.5 text-slate-300">→</span>}
                {s}
              </span>
            ))}
          </p>
        )}
      </div>
    );
  }

  if (action === "add_material") {
    const material = data.material ?? {};
    const lot = data.lot ?? null;
    return (
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
        <p className="font-semibold text-slate-800">{material.name}</p>
        <p className="mt-1 text-slate-500">
          {material.code ? <span>Code: {material.code} · </span> : ""}Unit: {material.unit || "—"}
          {lot ? <span> · Lot: {lot.lot_number} ({data.quantity} {material.unit || "units"})</span> : null}
        </p>
      </div>
    );
  }

  if (action === "add_asset") {
    const asset = data.asset ?? {};
    return (
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
        <p className="font-semibold text-slate-800">{asset.name}</p>
        <p className="mt-1 text-slate-500">
          {asset.asset_type ? <span>Type: {asset.asset_type} · </span> : ""}
          {asset.location ? <span>Location: {asset.location}</span> : ""}
        </p>
      </div>
    );
  }

  if (action === "add_shift") {
    const shift = data.shift ?? {};
    return (
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
        <p className="font-semibold text-slate-800">{shift.name}</p>
        <p className="mt-1 text-slate-500">
          {shift.start_time} → {shift.end_time}
        </p>
      </div>
    );
  }

  if (action === "add_user") {
    const user = data.user ?? {};
    return (
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
        <p className="font-semibold text-slate-800">{user.fullName}</p>
        <p className="mt-1 text-slate-500">
          {user.email} · {user.role}
        </p>
      </div>
    );
  }

  if (action === "status") {
    const rows: [string, number, React.ReactNode][] = [
      ["Processes", data.processes, <Wrench key="p" className="h-3.5 w-3.5" aria-hidden />],
      ["Materials", data.materials, <Package key="m" className="h-3.5 w-3.5" aria-hidden />],
      ["Assets", data.assets, <Cpu key="a" className="h-3.5 w-3.5" aria-hidden />],
      ["Shifts", data.shifts, <Clock key="s" className="h-3.5 w-3.5" aria-hidden />],
      ["Users", data.users, <Users key="u" className="h-3.5 w-3.5" aria-hidden />],
      ["Employees", data.employees, <UserRound key="e" className="h-3.5 w-3.5" aria-hidden />],
    ];
    return (
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {rows.map(([label, value, icon]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <p className="flex items-center gap-1.5 text-slate-400">
              {icon}
              {label}
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-800">{value}</p>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

export default function Onboarding() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get("/onboarding/status").then(({ data }) => setStatus(data)).catch(() => {});
    setMessages([
      {
        role: "assistant",
        content:
          "Hi! I'm your FactoryOS onboarding assistant. I can help you configure your factory — processes, materials, machines, shifts, and users. What would you like to set up first?",
        action: "help",
      },
    ]);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content }]);
    setInput("");
    setLoading(true);

    try {
      const { data } = await api.post("/onboarding/chat", { message: content, history });
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply, action: data.action, data: data.data }]);
      if (data.onboarded && status) setStatus({ ...status, onboarded: true });
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Please try again.", action: "chat" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">AI Onboarding</h1>
            <p className="text-sm text-slate-500">Configure your factory by chatting with an assistant</p>
          </div>
        </div>
        {status?.onboarded ? (
          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}>
            Factory configured
          </Badge>
        ) : (
          <Badge variant="warning" dot>
            Setup in progress
          </Badge>
        )}
      </div>

      {status?.onboarded && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <Factory className="h-4 w-4 shrink-0" aria-hidden />
          Your factory is fully set up. You can still make changes here at any time.
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-4 shadow-card">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm text-white shadow-sm">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="flex justify-start">
              <div className="flex max-w-[85%] items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                  <Bot className="h-4 w-4" aria-hidden />
                </span>
                <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 shadow-sm">
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.action && <ActionPanel action={m.action} data={m.data} />}
                </div>
              </div>
            </div>
          ),
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-400 shadow-sm">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300 [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300 [animation-delay:300ms]" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {messages.length <= 2 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => handleSend(s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSend();
            }}
            placeholder="Describe what you want to set up…"
            aria-label="Message"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          <Send className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        </div>
        <Button onClick={() => handleSend()} disabled={loading || !input.trim()} iconRight={<ArrowUp className="h-4 w-4" aria-hidden />}>
          Send
        </Button>
      </div>
    </div>
  );
}
