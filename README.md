
# FactoryOS

**The free, open‑source factory operating system for Indian SMEs.**

Replace pen‑and‑paper with a single digital platform that works for any manufacturing process—CNC machining, alloy casting, extrusion, injection molding, and more.  
Go from zero to a fully digitized factory in **15 minutes**, with no IoT hardware, no cloud subscriptions, and no per‑factory fees.

---

## Table of Contents
- [Why FactoryOS](#why-factoryos)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [API Overview](#api-overview)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Why FactoryOS
Most small and medium factories still run on paper – job cards, inspection sheets, material registers, downtime logs.  
Going global requires digital traceability, real‑time KPIs, and auditable processes.  
Existing enterprise solutions cost lakhs of rupees and need dedicated IT teams.

**FactoryOS gives you all of that for free, on your own machine, with no internet required for daily operations.**

- ✅ **Multi‑tenant** – one installation serves an entire industrial zone; each factory gets its own isolated data.
- ✅ **No IoT needed** – works purely with manual operator input; sensors can be added later.
- ✅ **AI‑ready** – a built‑in copilot that understands natural language commands ("Add 500 kg of Aluminum 6061", "What was today's defect rate?").
- ✅ **Offline‑first PWA** – operators log production even when the internet is down.
- ✅ **Global compliance** – full material lot traceability, inspection records, and corrective actions.

---

## Features (Phase 1 – Complete)

| Module | Description |
|--------|-------------|
| **Multi‑tenant isolation** | Row‑Level Security, JWT authentication, role‑based access (admin/operator) |
| **Process Builder** | Define custom production steps with checklists, cycle times, and optional steps |
| **Work Order Management** | Digital job cards, routing, status transitions (DRAFT → RELEASED → IN_PROGRESS → COMPLETED) |
| **Production Tracking** | Good/reject quantities, downtime logging with configurable reason codes |
| **Quality Inspection** | Inspection templates, digital checklists (numeric/pass‑fail/boolean), non‑conformance reports, corrective actions |
| **Material Traceability** | Lot‑wise inventory, material issue to work orders, complete genealogy (lot → part → customer) |
| **Asset & Preventive Maintenance** | Machine registry, PM schedules, maintenance logs, tool crib with calibration tracking |
| **Workforce & Shift Management** | Employee profiles, skills/certifications, shift scheduling, attendance with check‑in/out |
| **KPI Dashboard & Andon TV** | Real‑time OEE, production vs plan, quality yield, downtime Pareto, shop‑floor TV mode |
| **AI‑Powered Onboarding** | Conversational chat that sets up your entire factory in 15 minutes (local LLM or rule‑based) |
| **Universal AI Copilot** | Floating chat assistant on every page – create orders, log production, query KPIs, all via natural language |

All features are accessible through a clean, modern UI built with a custom design system.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + PWA (offline‑capable) |
| Backend | Node.js 20 + Express + TypeScript |
| Database | PostgreSQL 15 (multi‑tenant with Row‑Level Security) |
| Authentication | JWT (8‑hour expiry) + bcryptjs |
| AI / LLM | Ollama (local) + rule‑based fallback (no API keys, no internet) |
| Package Manager | pnpm workspaces (monorepo) |
| Containerisation | Docker (PostgreSQL only; backend runs locally for dev) |

---

## Architecture

```
factory-os/
├── packages/
│   ├── shared/          # TypeScript interfaces (Tenant, User, WorkOrder...)
│   ├── backend/         # Express API, services, migrations, middleware
│   └── frontend/        # React PWA, Vite, Tailwind, design system
├── docker-compose.yml   # PostgreSQL service
├── pnpm-workspace.yaml  # Monorepo configuration
└── .env.example         # Environment template
```

### Middleware chain
Every protected API request passes through:
```
tenantContext → database (RLS scope) → auth (JWT verify) → enforceTenantMatch → route handler
```

All tenant‑data tables use composite primary keys `(id, tenant_id)` and Row‑Level Security policies.

---

## Getting Started

### Prerequisites
- Node.js ≥ 20
- pnpm (install with `npm install -g pnpm` or enable Corepack)
- Docker Desktop (for PostgreSQL)
- [Ollama](https://ollama.com) (optional, for AI features)

### 1. Clone and install
```bash
git clone https://github.com/adityajatad-spec/Adisaso-Agent.git
cd factory-os
pnpm install
```

### 2. Start PostgreSQL
```bash
docker compose up -d
```

### 3. Configure environment
```bash
cp packages/backend/.env.example packages/backend/.env
# Edit .env – defaults work for local Docker PostgreSQL
```

### 4. Run migrations & seed
```bash
pnpm --filter @factory-os/backend db:migrate
pnpm --filter @factory-os/backend db:seed
```

### 5. (Optional) Enable the local AI
Install Ollama, pull a model, and add to `.env`:
```bash
ollama pull phi3:3.8b
# Add to packages/backend/.env:
# OLLAMA_URL=http://localhost:11434
# OLLAMA_MODEL=phi3:3.8b
# USE_LLM=true
```

### 6. Start development servers
```bash
pnpm dev
```
- Frontend: http://localhost:3000
- Backend: http://localhost:4000

### Default credentials
- Tenant: `demo`
- Email: `admin@demo.com`
- Password: `admin123`

---

## API Overview

| Endpoint prefix | Purpose |
|-----------------|---------|
| `/api/auth` | Signup, login, token validation |
| `/api/tenants` | Multi‑tenant management |
| `/api/processes` | Process definitions with steps |
| `/api/work-orders` | Digital job cards, routing, production logs |
| `/api/downtime` | Downtime reasons, start/end events |
| `/api/inspections` | Templates, inspection results |
| `/api/non-conformances` | NC reporting, corrective actions |
| `/api/materials` | Materials, lots, issue & traceability |
| `/api/assets` | Machines, maintenance schedules, logs |
| `/api/tools` | Tool crib, calibration tracking |
| `/api/employees` | Employee profiles, skills |
| `/api/shifts` | Shift creation, assignment |
| `/api/attendance` | Check‑in/out, attendance logs |
| `/api/analytics` | KPI, Andon board, production charts |
| `/api/onboarding` | AI‑powered factory setup |
| `/api/copilot` | Universal AI assistant (Phase 2) |

All endpoints require `X-Tenant-ID` header and `Authorization: Bearer <token>` (except public signup/login).

---

## Deployment

### Free on‑premise (Raspberry Pi / old PC)
- Run the entire stack (frontend + backend + PostgreSQL) on a single machine with Docker Compose.
- Expose securely via Cloudflare Tunnel (no public IP required).
- Zero recurring cost – ideal for an industrial zone.

### Cloud free tiers
- **Frontend**: Vercel or Netlify (free).
- **Backend**: Render, Railway, or Fly.io (free allowances).
- **Database**: Neon or Supabase (free PostgreSQL up to 500 MB).

A detailed deployment guide will be added once Phase 2 is complete.

---

## Roadmap

- **Phase 1 (done)** – Core manufacturing digitisation.
- **Phase 2 (in progress)** – Supplier & Purchase Order, Sales & Invoicing, Universal AI Copilot.
- **Phase 3** – Accounting, Taxation (GST), Payroll.
- **Phase 4** – Advanced analytics, mobile apps, ERP connectors.
- **Phase 5** – White‑label, marketplace, enterprise support.

---

## Contributing

We welcome contributions! Please open an issue or a pull request.

1. Fork the repo
2. Create a feature branch
3. Commit your changes
4. Open a PR against `main`

For major changes, please open an issue first to discuss what you would like to change.

---

## License

[MIT](LICENSE) – free for commercial and private use.

---

**Built with ❤️ for Indian manufacturing**
```

