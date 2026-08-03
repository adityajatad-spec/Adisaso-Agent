import type { PoolClient } from "pg";
import * as processService from "./processService.js";
import * as materialService from "./materialService.js";
import * as assetService from "./assetService.js";
import * as workforceService from "./workforceService.js";
import * as userService from "./userService.js";

// ── Config ──

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "llama3";

export type OnboardingIntent =
  | "define_process"
  | "add_material"
  | "add_asset"
  | "add_shift"
  | "add_user"
  | "complete_onboarding"
  | "status"
  | "help"
  | "chat";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface OnboardingResult {
  reply: string;
  action: OnboardingIntent;
  data: Record<string, unknown> | null;
  onboarded: boolean;
}

const LLM_INTENTS: OnboardingIntent[] = [
  "define_process",
  "add_material",
  "add_asset",
  "add_shift",
  "add_user",
  "complete_onboarding",
  "status",
  "help",
  "chat",
];

const SYSTEM_PROMPT = `You are an AI assistant that helps a factory manager configure their FactoryOS tenant through conversation. Guide them step by step through setting up processes, materials, assets, shifts, and users.

Respond with ONLY valid JSON. No markdown, no prose outside the JSON.

The JSON must have this exact shape:
{"intent": "<intent>", "reply": "<short friendly message>", "data": { ... }}

Allowed intents: define_process, add_material, add_asset, add_shift, add_user, complete_onboarding, status, chat.

Field requirements per intent:
- define_process: data = {"name": string, "description"?: string, "steps": [{"name": string}]}. The steps array is required and must contain at least one step. If the user did not provide steps, ask for them in reply and return data = {}.
- add_material: data = {"name": string, "code"?: string, "unit"?: string, "quantity"?: number, "supplier"?: string}
- add_asset: data = {"name": string, "assetType"?: string, "location"?: string, "serialNumber"?: string}
- add_shift: data = {"name": string, "startTime": "HH:MM", "endTime": "HH:MM"}
- add_user: data = {"fullName": string, "email": string, "role"?: "operator"|"supervisor"|"admin"}
- complete_onboarding: data = {}
- status: data = {}
- chat: data = {}

Rules:
- Never invent entity fields the user did not provide. If information is missing, use the same intent with data = {} and a reply asking for what is missing.
- For greetings, help, or small talk use intent "chat" with a helpful reply.
- Keep replies short (1-3 sentences).`;

// ── Value helpers ──

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

function num(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function cleanToken(s: string): string {
  return s.replace(/[.,;:]+$/g, "").trim();
}

// ── Onboarding status ──

export async function getOnboardingStatus(db: PoolClient, tenantId: string) {
  const { rows } = await db.query(
    `SELECT
       (SELECT COUNT(*)::int FROM process_definitions pd WHERE pd.tenant_id = $1 AND pd.is_active = true) AS processes,
       (SELECT COUNT(*)::int FROM materials m WHERE m.tenant_id = $1 AND m.is_active = true) AS materials,
       (SELECT COUNT(*)::int FROM assets a WHERE a.tenant_id = $1) AS assets,
       (SELECT COUNT(*)::int FROM shifts s WHERE s.tenant_id = $1) AS shifts,
       (SELECT COUNT(*)::int FROM users u WHERE u.tenant_id = $1) AS users,
       (SELECT COUNT(*)::int FROM employee_profiles ep WHERE ep.tenant_id = $1) AS employees,
       COALESCE((SELECT (configuration->>'onboarded')::boolean FROM tenants WHERE id = $1), false) AS onboarded`,
    [tenantId],
  );
  return rows[0];
}

async function markOnboarded(db: PoolClient, tenantId: string) {
  await db.query(
    `UPDATE tenants
     SET configuration = configuration || $2::jsonb
     WHERE id = $1`,
    [tenantId, JSON.stringify({ onboarded: true, onboardedAt: new Date().toISOString() })],
  );
}

// ── Ollama integration ──

function isLlmEnabled(): boolean {
  return process.env.USE_LLM !== "false";
}

async function callOllama(messages: ChatMessage[]): Promise<string | null> {
  if (!isLlmEnabled()) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);

  try {
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages,
        stream: false,
        format: "json",
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const payload: unknown = await res.json();
    const content = (payload as { message?: { content?: unknown } })?.message?.content;
    return typeof content === "string" ? content : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function parseLlmJson(content: string): { intent?: string; reply?: string; data?: Record<string, unknown> } | null {
  try {
    const stripped = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/g, "").trim();
    const parsed = JSON.parse(stripped);
    if (parsed && typeof parsed === "object") return parsed;
    return null;
  } catch {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(content.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function hasRequiredFields(intent: OnboardingIntent, data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  switch (intent) {
    case "define_process":
      return !!str(data.name) && Array.isArray(data.steps) && data.steps.length > 0;
    case "add_material":
    case "add_asset":
    case "add_shift":
      return !!str(data.name);
    case "add_user":
      return !!str(data.email);
    default:
      return true;
  }
}

// ── Intent execution (shared by LLM + rules) ──

async function applyIntent(
  db: PoolClient,
  tenantId: string,
  intent: OnboardingIntent,
  raw: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const data = raw ?? {};

  switch (intent) {
    case "define_process": {
      const name = str(data.name);
      if (!name) throw new Error("Process name is missing");
      const steps = Array.isArray(data.steps)
        ? data.steps
            .map((s, i) => {
              const name = typeof s === "string" ? s : str((s as { name?: unknown })?.name);
              return { sequenceNumber: i + 1, name: name ?? `Step ${i + 1}` };
            })
            .filter((s): s is { sequenceNumber: number; name: string } => !!s.name)
        : [];
      const finalSteps =
        steps.length > 0
          ? steps
          : [
              { sequenceNumber: 1, name: "Material Issue" },
              { sequenceNumber: 2, name: "Production" },
              { sequenceNumber: 3, name: "Quality Inspection" },
              { sequenceNumber: 4, name: "Packaging" },
            ];
      const process = await processService.createProcess(db, tenantId, {
        name,
        description: str(data.description),
        steps: finalSteps,
      });
      return { process, steps: finalSteps.map((s) => s.name) };
    }

    case "add_material": {
      const name = str(data.name);
      if (!name) throw new Error("Material name is missing");
      const code = str(data.code);
      const unit = str(data.unit);
      const material = await materialService.createMaterial(db, tenantId, { name, code, unit });
      const quantity = num(data.quantity);
      let lot: Record<string, unknown> | null = null;
      if (quantity && quantity > 0) {
        lot = await materialService.receiveLot(db, tenantId, {
          materialId: material.id,
          lotNumber: `LOT-${(code ?? "MAT").toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          supplierName: str(data.supplier),
          quantityReceived: quantity,
        });
      }
      return { material, lot, quantity };
    }

    case "add_asset": {
      const name = str(data.name);
      if (!name) throw new Error("Asset name is missing");
      const asset = await assetService.createAsset(db, tenantId, {
        name,
        assetType: str(data.assetType) ?? "Equipment",
        location: str(data.location),
        serialNumber: str(data.serialNumber),
      });
      return { asset };
    }

    case "add_shift": {
      const name = str(data.name);
      if (!name) throw new Error("Shift name is missing");
      const startTime = str(data.startTime) ?? "08:00";
      const endTime = str(data.endTime) ?? "17:00";
      const shift = await workforceService.createShift(db, tenantId, {
        name,
        startTime,
        endTime,
        isActive: data.isActive !== false,
      });
      return { shift };
    }

    case "add_user": {
      const email = str(data.email);
      if (!email) throw new Error("User email is missing");
      const fullName = str(data.fullName) ?? email.split("@")[0];
      const roleRaw = str(data.role)?.toLowerCase();
      const role = roleRaw && ["admin", "operator", "supervisor", "manager"].includes(roleRaw) ? roleRaw : "operator";
      const user = await userService.createUser(db, tenantId, email, str(data.password) ?? "factory123", fullName, role);
      return { user };
    }

    case "complete_onboarding": {
      await markOnboarded(db, tenantId);
      return { onboarded: true };
    }

    case "status": {
      return { status: await getOnboardingStatus(db, tenantId) };
    }

    default:
      return {};
  }
}

// ── Reply generation (rules path) ──

function buildRuleReply(intent: OnboardingIntent, data: Record<string, unknown>): string {
  switch (intent) {
    case "define_process": {
      const steps = (data.steps as string[]) ?? [];
      const name = str((data.process as Record<string, unknown>)?.name) ?? "process";
      return steps.length > 0
        ? `I've created the "${name}" process with ${steps.length} step${steps.length !== 1 ? "s" : ""}: ${steps.join(" → ")}. What else would you like to set up?`
        : `I've created the "${name}" process. What else would you like to set up?`;
    }
    case "add_material": {
      const material = (data.material as Record<string, unknown>) ?? {};
      const lot = data.lot as Record<string, unknown> | null;
      const quantity = num(data.quantity);
      const name = str(material.name) ?? "material";
      const code = str(material.code) ? ` (${material.code})` : "";
      if (lot && quantity) {
        const unit = str(material.unit) ?? "units";
        return `Added ${name}${code} to your inventory with an initial lot ${lot.lot_number} of ${quantity} ${unit}. What would you like to set up next?`;
      }
      return `Added ${name}${code} to your material master. You can tell me a quantity to receive into stock whenever you're ready. What else can I help you set up?`;
    }
    case "add_asset": {
      const asset = (data.asset as Record<string, unknown>) ?? {};
      const name = str(asset.name) ?? "asset";
      const type = str(asset.asset_type) ?? "Equipment";
      const location = str(asset.location) ? ` in ${asset.location}` : "";
      return `Registered the ${type} "${name}"${location}. What else should we configure?`;
    }
    case "add_shift": {
      const shift = (data.shift as Record<string, unknown>) ?? {};
      const name = str(shift.name) ?? "shift";
      const start = str(shift.start_time) ?? "08:00";
      const end = str(shift.end_time) ?? "17:00";
      return `Created the "${name}" shift running ${start} → ${end}. What's next on your list?`;
    }
    case "add_user": {
      const user = (data.user as Record<string, unknown>) ?? {};
      return `Created ${str(user.fullName) ?? "user"} (${str(user.email)}) as ${str(user.role) ?? "operator"}. They can sign in with the default password "factory123". What else?`;
    }
    case "complete_onboarding": {
      return "Onboarding complete — your factory is now configured. You can keep chatting to make changes, or start creating work orders from the dashboard.";
    }
    case "status": {
      const s = (data.status as Record<string, unknown>) ?? {};
      return `Here's where you stand: ${s.processes} process(es), ${s.materials} material(s), ${s.assets} asset(s), ${s.shifts} shift(s), ${s.users} user(s). Add more, ask for a summary anytime, or say "we're done" to finish onboarding.`;
    }
    case "help": {
      return "I can help you set up your factory. Try messages like: \"I need a process called CNC Machining with steps Material Issue, CNC Milling, Deburring, Final Inspection\", \"Add material Aluminum 6061 with code AL6061, unit kg, quantity 500\", \"Register a CNC Mill machine called CNC-01\", \"Create a shift called Morning Shift from 06:00 to 14:00\", or \"Add user jane@demo.com as operator\". When everything is configured, just tell me you're done.";
    }
    default:
      return "I didn't quite catch that. You can ask me to set up a process, material, asset, shift, or user — or say \"help\" for examples.";
  }
}

// ── Rule-based intent detection & extraction ──

function detectIntent(message: string): OnboardingIntent {
  const m = message.toLowerCase();

  if (/(finish|finalize|complete|wrap up|all done|done setting up|that'?s all|we'?re done|we are done|i'?m done|no more)/.test(m) && /(onboard|setup|config|done|all)/.test(m)) {
    return "complete_onboarding";
  }
  if (/\b(status|summary|progress|overview|how far|what (do we have|is set up|have we set up)|where are we)\b/.test(m)) {
    return "status";
  }
  if (/\b(process|workflow|routing)\b/.test(m)) {
    return "define_process";
  }
  if (/(add|create|invite|register|set up|onboard).*\b(user|operator|supervisor|admin|account|employee)\b/.test(m)) {
    return "add_user";
  }
  if (/\b(material|raw material|inventory|stock|raw)\b/.test(m)) {
    return "add_material";
  }
  if (/\b(asset|machine|equipment|cnc|press|lathe|drill|conveyor|robot|furnace|welder|molder|injection|packaging)\b/.test(m)) {
    return "add_asset";
  }
  if (/\b(shift|working hours|schedule)\b/.test(m)) {
    return "add_shift";
  }
  if (/\b(hi|hello|hey|help|start|get started|what can you do|guide me)\b/.test(m)) {
    return "help";
  }
  return "chat";
}

function extractProcess(message: string): { name?: string; description?: string; steps: string[] } {
  const m = message.trim();
  let name: string | undefined;

  const named = /(?:process|workflow|routing)\s+(?:named|called|for|is)\s+["']?([^"',.;]+?)["']?(?=\s+(?:with|that\s+has|steps?)\b|,|;|\.|$)/i.exec(m);
  if (named) name = cleanToken(named[1]);

  if (!name) {
    const withSteps = /(?:process|workflow|routing)\s+["']?([A-Za-z][A-Za-z0-9 &_-]*?)["']?\s+(?:with|that has)/i.exec(m);
    if (withSteps) name = cleanToken(withSteps[1]);
  }

  const steps = extractStepList(m);
  return { name, steps };
}

function extractStepList(message: string): string[] {
  let segment = "";

  const idx = message.search(/steps?\s*[:=]?/i);
  if (idx !== -1) {
    segment = message.slice(idx).replace(/^steps?\s*[:=]?\s*/i, "");
  } else {
    const alt = /(?:operations?|activities|tasks|stations?)\s*[:=]?\s*([A-Za-z].*)/i.exec(message);
    if (alt) segment = alt[1];
  }

  if (!segment.trim()) return [];

  segment = segment.replace(/[.!?]+\s*$/g, "").trim();
  return segment
    .split(/\s*(?:,|;|\band\b|\bthen\b|\n|->|→)\s*/i)
    .map((s) => s.replace(/[.!?]+$/, "").trim())
    .filter(Boolean);
}

function extractKeyed(key: string, message: string): string | undefined {
  const re = new RegExp(`(?:^|\\s)${key}\\s*(?:[:=])?\\s*["']?([A-Za-z0-9 _.-]+?)["']?(?:\\s|,|;|$|\\.)`, "i");
  const match = re.exec(message);
  return match ? cleanToken(match[1]) : undefined;
}

function extractNamed(message: string): string | undefined {
  const match = /(?:named|called)\s+["']?([A-Za-z][A-Za-z0-9 ._-]*?)["']?(?=\s+(?:as|with|at|in|role|email|password)\b|,|;|\.|$)/i.exec(message);
  return match ? cleanToken(match[1]) : undefined;
}

function extractMaterial(message: string): { name?: string; code?: string; unit?: string; quantity?: number; supplier?: string } {
  const m = message;
  let name: string | undefined;

  const matNamed = /(?:material|raw material|item|supply)\s+(?:named|called|is|for)?\s*["']?([A-Za-z][A-Za-z0-9 .&_-]*?)["']?(?=\s+(?:with|code|unit|quantity|from|supplier)\b|,|;|\.|$)/i.exec(m);
  if (matNamed) name = cleanToken(matNamed[1]);

  if (!name) {
    const add = /\b(?:add|create)\s+([A-Za-z][A-Za-z0-9 &.-]*?)(?=\s+(?:with|code|unit|quantity|supplier|from|,|;|$))/i.exec(m);
    if (add) name = cleanToken(add[1]);
  }

  const code = extractKeyed("code", m) ?? extractKeyed("sku", m);

  const unitRe = /(?:unit|uom)\s*[:=]?\s*["']?([a-z]+)["']?/i.exec(m);
  const unit = unitRe ? unitRe[1] : undefined;

  let quantity: number | undefined;
  const qtyRe = /(?:quantity|order|receive|initial|stock)\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(kg|g|lbs?|units?|pcs|pieces?|liters?|boxes?|rolls?|sheets?)?/i.exec(m);
  if (qtyRe) {
    quantity = Number(qtyRe[1]);
  } else {
    const qtyBare = /(\d+(?:\.\d+)?)\s*(kg|lbs?|units?|pcs|pieces?|liters?|boxes?|rolls?|sheets?)\b/i.exec(m);
    if (qtyBare) quantity = Number(qtyBare[1]);
  }

  const supplier = /(?:from|supplier)\s+["']?([A-Za-z][A-Za-z0-9 .&'-]*?)["']?(?:\s|,|;|\.|$)/i.exec(m);

  return { name, code, unit, quantity, supplier: supplier ? cleanToken(supplier[1]) : undefined };
}

function extractAsset(message: string): { name?: string; assetType?: string; location?: string; serialNumber?: string } {
  const m = message;
  const TYPE = "cnc\\s*(?:mill|machining)?|injection\\s*(?:molder|moulding)|press|lathe|drill\\s*(?:press)?|conveyor\\s*(?:belt)?|robot|welder|welding\\s*machine|furnace|packaging\\s*machine|3d\\s*printer";
  const typeAfter = new RegExp(`(?:machine|asset|equipment)\\s*(?:of\\s+type|type)?\\s*(?:named|called|is)?\\s*(?:a|an)?\\s*(${TYPE})`, "i").exec(m);
  const typeBefore = new RegExp(`\\b(${TYPE})\\s+machine\\b`, "i").exec(m);
  const assetType = typeAfter ? cleanToken(typeAfter[1]) : typeBefore ? cleanToken(typeBefore[1]) : undefined;

  let name = extractKeyed("name", m) ?? extractNamed(m);
  if (!name && assetType) {
    name = assetType.replace(/\s+/g, "-");
  }
  if (!name) {
    const add = /(?:add|register|create)\s+["']?([A-Za-z][A-Za-z0-9 ._-]*?)["']?(?=\s+in|\s+at|\s+with|\s+serial|$)/i.exec(m);
    if (add) name = cleanToken(add[1]);
  }

  const location =
    /(?:located|location)\s+in\s+["']?([A-Za-z0-9 ,'-]+?)["']?(?:,|\.|$)/i.exec(m) ??
    /\bin\s+["']?([A-Za-z0-9][A-Za-z0-9 ,'-]*?)["']?\s*$/i.exec(m);
  const serialNumber = extractKeyed("serial", m) ?? extractKeyed("sn", m);

  return { name, assetType, location: location ? cleanToken(location[1]) : undefined, serialNumber };
}

function normalizeTime(hour: string, minute: string, ampm: string | undefined): string {
  let h = parseInt(hour, 10);
  const m = minute ? parseInt(minute, 10) : 0;
  if (ampm) {
    const lower = ampm.toLowerCase();
    if (lower === "pm" && h < 12) h += 12;
    if (lower === "am" && h === 12) h = 0;
  }
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function extractShift(message: string): { name?: string; startTime?: string; endTime?: string } {
  const m = message;
  let name = /(?:shift)\s+(?:named|called|is)?\s*["']?([^"',;]+?)["']?(?=\s+(?:from|start(?:ing)?|runs?|at)\b|,|;|\.|$)/i.exec(m);
  const shiftName = name ? cleanToken(name[1]) : undefined;

  let startTime: string | undefined;
  let endTime: string | undefined;

  const range = /(?:from|start(?:ing)?(?:\s+at)?)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|until|till)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(m);
  if (range) {
    startTime = normalizeTime(range[1], range[2] ?? "00", range[3]);
    endTime = normalizeTime(range[4], range[5] ?? "00", range[6]);
  } else {
    const bare = /(\d{1,2}):(\d{2})\s*(?:-|to|–)\s*(\d{1,2}):(\d{2})/i.exec(m);
    if (bare) {
      startTime = normalizeTime(bare[1], bare[2], undefined);
      endTime = normalizeTime(bare[3], bare[4], undefined);
    }
  }

  if (!startTime || !endTime) {
    const lower = (shiftName ?? "").toLowerCase();
    if (/morning/.test(lower)) { startTime = "06:00"; endTime = "14:00"; }
    else if (/(afternoon|evening|night|graveyard)/.test(lower)) { startTime = "14:00"; endTime = "22:00"; }
    else { startTime = "08:00"; endTime = "17:00"; }
  }

  return { name: shiftName, startTime, endTime };
}

function extractUser(message: string): { fullName?: string; email?: string; role?: string; password?: string } {
  const m = message;
  const email = /\b[\w.+-]+@[\w-]+\.[\w.]+\b/.exec(m)?.[0];

  const roleRe = /(?:role|as(?:\s+an?)?)\s*(?:of|as)?\s*(admin|operator|supervisor|manager|quality\s*inspector|maintenance\s*technician|technician)/i.exec(m);
  const role = roleRe ? roleRe[1].toLowerCase() : undefined;

  const fullName = extractNamed(m);

  const password = /(?:password)\s*(?:is|=)?\s*["']?(\S+)["']?/i.exec(m)?.[1];

  if (!fullName && email) {
    const local = email.split("@")[0].replace(/[._-]+/g, " ");
    return { fullName: local.replace(/\b\w/g, (c) => c.toUpperCase()), email, role, password };
  }
  return { fullName, email, role, password };
}

// ── Main entry ──

async function tryLlm(
  db: PoolClient,
  tenantId: string,
  message: string,
  conversationHistory: ChatMessage[],
  onboarded: boolean,
): Promise<OnboardingResult | null> {
  const messages: ChatMessage[] = [
    { role: "assistant", content: SYSTEM_PROMPT },
    ...conversationHistory.slice(-12),
    { role: "user", content: message },
  ];

  const raw = await callOllama(messages);
  if (!raw) return null;

  const parsed = parseLlmJson(raw);
  if (!parsed) return null;

  const intent = LLM_INTENTS.includes(parsed.intent as OnboardingIntent)
    ? (parsed.intent as OnboardingIntent)
    : "chat";
  const llmReply = str(parsed.reply);

  if (intent === "chat" || intent === "help" || !hasRequiredFields(intent, parsed.data)) {
    return {
      reply: llmReply ?? buildRuleReply("chat", {}),
      action: intent === "help" ? "help" : "chat",
      data: null,
      onboarded,
    };
  }

  try {
    const data = await applyIntent(db, tenantId, intent, parsed.data ?? {});
    const reply = llmReply ?? buildRuleReply(intent, data);
    const newOnboarded = intent === "complete_onboarding" ? true : onboarded;
    return { reply, action: intent, data, onboarded: newOnboarded };
  } catch {
    return {
      reply: llmReply ?? "I couldn't create that. Please provide the missing details and try again.",
      action: "chat",
      data: null,
      onboarded,
    };
  }
}

async function processWithRules(
  db: PoolClient,
  tenantId: string,
  message: string,
  onboarded: boolean,
): Promise<OnboardingResult> {
  const intent = detectIntent(message);
  let data: Record<string, unknown> = {};

  if (intent === "define_process") {
    const extracted = extractProcess(message);
    if (!extracted.name) {
      return {
        reply: "I didn't catch the process name. Try something like: \"I need a process called CNC Machining with steps Material Issue, CNC Milling, Deburring, Final Inspection.\"",
        action: "chat",
        data: null,
        onboarded,
      };
    }
    data = { name: extracted.name, description: extracted.description, steps: extracted.steps };
  } else if (intent === "add_material") {
    const extracted = extractMaterial(message);
    if (!extracted.name) {
      return {
        reply: "Which material should I add? For example: \"Add material Aluminum 6061 with code AL6061, unit kg, quantity 500\".",
        action: "chat",
        data: null,
        onboarded,
      };
    }
    data = extracted as Record<string, unknown>;
  } else if (intent === "add_asset") {
    const extracted = extractAsset(message);
    if (!extracted.name) {
      return {
        reply: "Which machine or asset should I register? For example: \"Register a CNC Mill machine called CNC-01 in Building A\".",
        action: "chat",
        data: null,
        onboarded,
      };
    }
    data = extracted as Record<string, unknown>;
  } else if (intent === "add_shift") {
    const extracted = extractShift(message);
    if (!extracted.name) {
      return {
        reply: "Which shift should I create? For example: \"Create a shift called Morning Shift from 06:00 to 14:00\".",
        action: "chat",
        data: null,
        onboarded,
      };
    }
    data = extracted as Record<string, unknown>;
  } else if (intent === "add_user") {
    const extracted = extractUser(message);
    if (!extracted.email && !extracted.fullName) {
      return {
        reply: "I can create a user for you. Tell me their email, name, and role — e.g. \"Add user jane@demo.com named Jane as operator\".",
        action: "chat",
        data: null,
        onboarded,
      };
    }
    data = extracted as Record<string, unknown>;
  }

  if (intent === "help") {
    return { reply: buildRuleReply("help", {}), action: "help", data: null, onboarded };
  }

  const applied = await applyIntent(db, tenantId, intent, data);
  const reply = buildRuleReply(intent, applied);
  return {
    reply,
    action: intent,
    data: intent === "status" ? (applied.status as Record<string, unknown>) : applied,
    onboarded: intent === "complete_onboarding" ? true : onboarded,
  };
}

export async function processOnboardingMessage(
  db: PoolClient,
  tenantId: string,
  message: string,
  conversationHistory: ChatMessage[] = [],
): Promise<OnboardingResult> {
  const trimmed = (message ?? "").trim();
  const history = Array.isArray(conversationHistory) ? conversationHistory : [];

  const status = await getOnboardingStatus(db, tenantId);
  const onboarded = status?.onboarded === true;

  const llmResult = await tryLlm(db, tenantId, trimmed, history, onboarded);
  if (llmResult) return llmResult;

  return processWithRules(db, tenantId, trimmed, onboarded);
}
