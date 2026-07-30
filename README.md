# FactoryOS

**Open‑source, multi‑tenant factory operating system**  
Replace pen‑and‑paper with a single digital platform that works for any manufacturing process – CNC machining, alloy casting, extrusion, injection molding, and more.

![Phase 1 Progress](https://img.shields.io/badge/Phase%201-82%25-brightgreen)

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
FactoryOS gives you all of that in a **single, zero‑cost (self‑hosted) platform** that you can set up in minutes per factory.

- ✅ **Multi‑tenant** – one installation serves an entire industrial zone; each factory gets isolated data.
- ✅ **No IoT needed** – works purely with manual operator input; later, sensors can be plugged in.
- ✅ **AI‑ready** – all data is timestamped, structured, and linked; plug in an AI assistant anytime.
- ✅ **Offline‑first PWA** – operators log production even when the internet is down.
- ✅ **Global compliance** – full material lot traceability, inspection records, and corrective actions.

---

## Features

| Module | Status |
|--------|--------|
| Multi‑tenant isolation (RLS + JWT) | ✅ Done |
| Authentication & Role‑based access (admin, operator) | ✅ Done |
| Process Builder (dynamic production steps) | ✅ Done |
| Work Order Management (DRAFT → RELEASED → IN_PROGRESS → COMPLETED) | ✅ Done |
| Production Tracking & Downtime Logging | ✅ Done |
| Quality Inspection & Non‑Conformance (checklists, NCs, corrective actions) | ✅ Done |
| Material Traceability & Inventory (lot tracking, stock updates) | ✅ Done |
| KPI Dashboard & Andon TV (real‑time OEE, shop‑floor screen) | ✅ Done |
| Asset & Preventive Maintenance | ⬜ In Progress |
| Workforce & Shift Management | ⬜ Planned |
| AI‑Powered Onboarding & Copilot | ⬜ Planned |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + PWA |
| Backend | Node.js 20 + Express + TypeScript |
| Database | PostgreSQL 15 (multi‑tenant with Row‑Level Security) |
| Authentication | JWT (8‑hour expiry) + bcryptjs |
| Package Manager | pnpm workspaces (monorepo) |
| Containerisation | Docker (PostgreSQL only; backend runs locally for dev) |
| Offline Support | Service Worker (vite‑plugin‑pwa) |

---

## Architecture

```
factory-os/
├── packages/
│   ├── shared/          # TypeScript interfaces (Tenant, User, WorkOrder...)
│   ├── backend/         # Express API, services, migrations, middleware
│   └── frontend/        # React PWA, Vite, Tailwind, i18next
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

### 1. Clone and install
```bash
git clone https://github.com/your-org/factory-os.git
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

### 5. Start development servers
```bash
pnpm dev
```
- Backend: http://localhost:4000
- Frontend: http://localhost:3000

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
| `/api/analytics` | KPI, Andon board, production charts |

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

A detailed deployment guide will be added once Phase 1 is complete.

---

## Roadmap

- **Phase 1 (current)**: Core manufacturing digitisation – processes, work orders, production, quality, inventory, dashboards.
- **Phase 2**: Maintenance & Tooling, Workforce/Shift Management, Supplier Portal.
- **Phase 3**: AI Copilot – natural language querying, predictive alerts, automated reporting.
- **Phase 4**: Mobile app, advanced analytics, IoT integration.

---

## Contributing

We welcome contributions! Please open an issue or a pull request.

1. Fork the repo
2. Create a feature branch
3. Commit your changes
4. Open a PR against `main`

---

## License

[MIT](LICENSE) – free for commercial and private use.

---

**Built with ❤️ by the Adisaso team**
