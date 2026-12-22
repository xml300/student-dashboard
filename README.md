# AttendIQ SMS (Student Dashboard)

A modular Student Management & Attendance platform built as a **Turborepo** monorepo with an **Express 5** API, a **React 19 + Vite** single-page application, **Drizzle ORM**, and **PostgreSQL**.

## Features

- **Role-Based Portals**: Dedicated experiences for **Students**, **Lecturers**, and **Administrators** backed by HTTP-only JWT cookie authentication (`access` + `refresh` tokens).
- **Compile-Time Modular Architecture**: Toggle domain modules (`attendance`, `courses`, `devices`, `schedule`, `activities`, `reports`, `auditLogs`) via `modules.config.json` or environment variables. Disabled modules are omitted from both the API and Web generated registries and completely tree-shaken out of the **esbuild** API bundle and **Vite** frontend bundle.
- **Typed UI Slot System & Boundary Guardrails**: Core layouts, pages, and API routes compose module functionality through typed manifests and slots, enforced by automated frontend and backend boundary linters (`npm run lint:boundaries`).
- **Database & Audit Trail**: PostgreSQL schema managed with Drizzle ORM, deterministic idempotent seeding, and append-only system audit logs for administrative actions.
- **Serverless & Monorepo Ready**: Configured with Turborepo and `vercel.json` for single-project deployment of both the SPA and Express API.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Monorepo & Tooling** | Turborepo, npm Workspaces, TypeScript 5.8 |
| **Frontend (`@attendiq/web`)** | React 19, Vite 6, React Router 7, Tailwind CSS 4, Radix UI, Lucide Icons, Recharts, jsPDF, SheetJS (`xlsx`) |
| **Backend (`@attendiq/api`)** | Express 5, esbuild (tree-shaken CJS bundle), JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `helmet`, `cors`, `compression`, `multer` |
| **Database (`@attendiq/db`)** | PostgreSQL (`pg`), Drizzle ORM, Drizzle Kit, Faker (deterministic seeding) |
| **Shared (`@attendiq/shared`)** | Shared types, error classes, validation helpers, logger, and module feature definitions |

## Repository Layout

```text
.
├── api/                  # Vercel serverless entry point wrapping @attendiq/api
├── apps/
│   ├── api/              # Express 5 REST API (@attendiq/api)
│   └── web/              # React 19 + Vite SPA (@attendiq/web)
├── packages/
│   ├── db/               # Drizzle schema, queries, migrations, and seeders (@attendiq/db)
│   └── shared/           # Shared types, validation, errors, and module flags (@attendiq/shared)
├── scripts/              # Module config generator, API/Web registry generators, esbuild API bundler, boundary linters
├── docs/                 # Deep-dive architectural guides
├── modules.config.json   # Local compile-time module toggles (generated via CLI)
├── turbo.json            # Turborepo task pipeline
└── vercel.json           # Vercel build and rewrite configuration
```

## Quick Start

### Prerequisites

- **Node.js** 20+ and **npm**
- **PostgreSQL** database instance

### 1. Clone and install dependencies

```bash
git clone https://github.com/xml300/student-dashboard.git
cd student-dashboard
npm install
```

### 2. Configure environment variables

Create a `.env` file in the repository root (loaded explicitly by `@attendiq/api`, `@attendiq/db`, and Drizzle Kit):

```env
# PostgreSQL connection string
POSTGRES_URL="postgresql://user:password@localhost:5432/student_dashboard"

# API server settings
PORT=4000
NODE_ENV=development
CORS_ORIGIN="http://localhost:5173"

# JWT signing secrets (set strong random strings in production)
JWT_ACCESS_SECRET="change-me-access-secret"
JWT_REFRESH_SECRET="change-me-refresh-secret"
```

### 3. Run database migrations and seed data

```bash
npm run db:migrate
npm run db:seed
```

### 4. Configure enabled modules (optional)

By default, all modules are enabled unless configured in `modules.config.json` or via `MODULES`. Use the interactive CLI or flags to select active modules:

```bash
# Enable all modules
npm run modules:config -- --all

# Enable only specific modules
npm run modules:config -- --only=courses,attendance

# Interactive prompt
npm run modules:config
```

### 5. Start the development servers

```bash
npm run dev
```

- **Frontend (Vite)**: `http://localhost:5173` (proxies `/api` requests to `http://localhost:4000`)
- **Backend (Express)**: `http://localhost:4000` (health check at `GET /api/health`)

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run all workspace dev servers in parallel via Turborepo |
| `npm run dev:api` | Run only the Express API (`@attendiq/api`) in watch mode |
| `npm run dev:web` | Regenerate the web module registry and start Vite (`@attendiq/web`) |
| `npm run build` | Build all packages and apps (generates API/Web registries, bundles API with esbuild, builds Vite SPA) |
| `npm run start` | Start the compiled Express API (`@attendiq/api`) |
| `npm run typecheck` | Run TypeScript checks across all workspaces and verify frontend & backend module boundaries |
| `npm run lint:boundaries` | Verify no cross-module or core-to-module imports exist in `apps/web` or `apps/api` |
| `npm run modules:config` | Generate `modules.config.json` and update API & Web `registry.generated.ts` files |
| `npm run db:migrate` | Run Drizzle SQL migrations against `POSTGRES_URL` |
| `npm run db:seed` | Run the deterministic, idempotent database seeder |

## Deployment

The repository includes a root [`vercel.json`](./vercel.json) configured for Turborepo:

- **Build command**: `npx turbo run build`
- **Static output**: `apps/web/dist`
- **API rewrites**: `/api/(.*)` routes to [`api/index.ts`](./api/index.ts), which exports the compiled Express app from `apps/api/dist/app`.
- **SPA fallback**: All other routes rewrite to `/index.html`.

Set `POSTGRES_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, and optionally `MODULES` / `VITE_MODULES` in your deployment environment.

## Further Documentation

- **[`documentation.md`](./documentation.md)** — Full technical documentation covering architecture, database schema, authentication, API routes, environment variables, and development workflows.
- **[`docs/feature-toggles-runtime-migration.md`](./docs/feature-toggles-runtime-migration.md)** — Detailed guide to the modular slot architecture and migrating from compile-time to runtime database-backed feature toggles.
