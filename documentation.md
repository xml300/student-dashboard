# AttendIQ SMS (Student Dashboard) — Technical Documentation

## 1. Introduction

**AttendIQ SMS** (`attendiq-sms`) is a modular web platform for managing students, courses, lecture sessions, attendance tracking, authorized devices, schedules, activities, reports, and system audit logs.

The application is structured as a **Turborepo** monorepo with:

- A standalone **Express 5** REST API (`@attendiq/api`)
- A **React 19 + Vite** single-page application (`@attendiq/web`)
- A shared **Drizzle ORM + PostgreSQL** data layer (`@attendiq/db`)
- A shared utilities, types, validation, and feature-flag package (`@attendiq/shared`)

It supports three roles across two portals:

- **Student Portal** (`/dashboard`, `/profile`, `/settings`, plus enabled student module routes)
- **Admin & Lecturer Portal** (`/admin`, `/admin/profile`, `/admin/settings`, plus enabled admin/lecturer module routes)

---

## 2. Technology Stack

### Monorepo & Build
- **Turborepo (`turbo`)** & **npm Workspaces** (`packages/*`, `apps/*`)
- **TypeScript 5.8** with shared base config (`tsconfig.base.json`)

### Frontend (`apps/web` — `@attendiq/web`)
- **React 19** & **React Router 7**
- **Vite 6** with custom module-registry plugin (`vite.config.ts`)
- **Tailwind CSS 4** (`@tailwindcss/vite`) & **Radix UI** primitives (`@radix-ui/react-label`, `@radix-ui/react-select`, `@radix-ui/react-slot`)
- **Lucide React** icons, **Recharts** charts, **jsPDF** / `jspdf-autotable` (PDF export), and **SheetJS (`xlsx`)** (spreadsheet export)

### Backend (`apps/api` — `@attendiq/api`)
- **Express 5** with `helmet`, `cors`, `compression`, `cookie-parser`, and `multer`
- **esbuild** (`scripts/build-api.mjs`) for fast, tree-shaken CommonJS bundles (`dist/server.js` and `dist/app.js`)
- **JWT Authentication** (`jsonwebtoken`) via HTTP-only cookies + **bcrypt** password hashing
- **tsx** for TypeScript development watch mode

### Database (`packages/db` — `@attendiq/db`)
- **PostgreSQL** (`pg` connection pool)
- **Drizzle ORM** (`drizzle-orm`) & **Drizzle Kit** (`drizzle-kit`)
- **Faker** (`@faker-js/faker`) for deterministic, idempotent database seeding

---

## 3. Monorepo Structure

```text
.
├── api/
│   └── index.ts                      # Vercel serverless entry point exporting Express app
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── app.ts                # Express app factory (middleware, /api mount, error handler)
│   │   │   ├── server.ts             # Standalone HTTP server entry point
│   │   │   ├── config/               # Env config (index.ts) & module feature resolution (features.ts)
│   │   │   ├── middleware/           # Express middleware (auth.ts, errorHandler.ts, requestContext.ts)
│   │   │   ├── lib/                  # Stateful/infra helpers (audit.ts, response.ts, moduleTypes.ts)
│   │   │   ├── utils/                # Pure helper utilities (sessions.ts)
│   │   │   ├── types/                # Express Request type augmentations (express.d.ts)
│   │   │   ├── routes/               # Always-on core routes (health, v1/auth, dashboard, profile, students)
│   │   │   │                         #   + v1/index.ts, admin.routes.ts, me.routes.ts mounting ENABLED_API_MODULES
│   │   │   └── modules/              # Strictly the 7 toggleable domain plugins + registry.generated.ts
│   │   │       ├── activities/
│   │   │       ├── attendance/
│   │   │       ├── audit-logs/
│   │   │       ├── courses/
│   │   │       ├── devices/
│   │   │       ├── reports/
│   │   │       └── schedule/
│   │   └── package.json
│   └── web/
│       ├── src/
│       │   ├── App.tsx               # Root router wrapped in ThemeProvider, AuthProvider, SlotProvider
│       │   ├── layouts/              # AuthLayout, Student/Admin shells & sidebars
│       │   ├── pages/                # Always-on core pages (auth/, student/, admin/)
│       │   ├── modules/              # Isolated toggleable domain plugins + registry.generated.ts
│       │   │   ├── activities/
│       │   │   ├── attendance/
│       │   │   ├── audit-logs/
│       │   │   ├── courses/
│       │   │   ├── devices/
│       │   │   ├── reports/
│       │   │   └── schedule/
│       │   ├── lib/                  # API client, auth context, theme, typed slot system (slots.tsx, moduleTypes.ts)
│       │   ├── components/           # Shared UI components
│       │   ├── hooks/                # Reusable React hooks
│       │   ├── styles/               # Global Tailwind styles
│       │   └── utils/                # Client utilities
│       ├── public/                   # Static assets & PWA webmanifest/icons
│       ├── vite.config.ts            # Vite config, /api dev proxy, modules.config.json watcher
│       └── package.json
├── packages/
│   ├── db/
│   │   ├── src/
│   │   │   ├── db/                   # PostgreSQL pool (index.ts) & Drizzle schema (schema.ts)
│   │   │   ├── models/               # Domain data models (Users, Students, Lecturers, etc.)
│   │   │   ├── queries/              # Dedicated query modules (admin-dashboard, course, device, profile, etc.)
│   │   │   └── scripts/              # migrate.ts and idempotent seeders.ts
│   │   └── drizzle.config.ts
│   └── shared/
│       └── src/
│           ├── features.ts           # APP_MODULES, DEFAULT_MODULES, parseModulesEnv
│           ├── errors.ts             # Shared HTTP/domain error classes
│           ├── validate.ts           # Input validation helpers
│           ├── logger.ts             # Structured logger
│           └── types/                # Shared DTOs, roles, and session types
├── scripts/
│   ├── generate-modules-config.mjs   # Interactive/flag CLI to generate modules.config.json & both registries
│   ├── generate-api-registry.mjs     # Generates apps/api/src/modules/registry.generated.ts
│   ├── generate-web-registry.mjs     # Generates apps/web/src/modules/registry.generated.ts
│   ├── build-api.mjs                 # Bundles & tree-shakes @attendiq/api via esbuild + bakes dist/modules.config.json
│   ├── check-backend-boundaries.mjs  # Enforces strict module isolation in apps/api/src
│   └── check-frontend-boundaries.mjs # Enforces strict module isolation in apps/web/src
├── docs/
│   └── feature-toggles-runtime-migration.md
├── modules.config.json               # Compile-time module flag map
├── turbo.json                        # Turborepo pipeline configuration
└── vercel.json                       # Vercel deployment configuration
```

---

## 4. Setup, Installation & Environment Variables

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/xml300/student-dashboard.git
   cd student-dashboard
   ```

2. **Install dependencies across all workspaces:**
   ```bash
   npm install
   ```

3. **Create the root `.env` file:**
   Both `@attendiq/api` (`apps/api/src/config/index.ts`) and `@attendiq/db` (`packages/db/src/db/index.ts`, `packages/db/drizzle.config.ts`, `packages/db/src/scripts/migrate.ts`) explicitly load `.env` from the repository root.

### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `POSTGRES_URL` | Yes | — | PostgreSQL connection string used by Drizzle ORM and `pg` |
| `PORT` | No | `4000` | Port for the standalone Express API server |
| `NODE_ENV` | No | `development` | Runtime environment (`development` \| `production`) |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Comma-separated list of allowed CORS origins |
| `JWT_ACCESS_SECRET` | Prod | Dev fallback | Secret for signing access JWTs (falls back to `JWT_SECRET` or `NEXTAUTH_SECRET`) |
| `JWT_REFRESH_SECRET` | Prod | Dev fallback | Secret for signing refresh JWTs (falls back to `JWT_SECRET` or `NEXTAUTH_SECRET`) |
| `JWT_ACCESS_TTL_SECONDS` | No | `3600` (1 hour) | Access token lifetime in seconds |
| `JWT_REFRESH_TTL_SECONDS` | No | `604800` (7 days) | Refresh token lifetime in seconds |
| `LOG_LEVEL` | No | Env-dependent | Logger verbosity level for `@attendiq/shared` |
| `MODULES` | No | All enabled | JSON object string overriding modules when `modules.config.json` is absent (e.g. `{"devices":false}`) |
| `VITE_MODULES` | No | Falls back to `MODULES` | Frontend-specific module override JSON string used by `generate-web-registry.mjs` |
| `VITE_API_BASE_URL` | No | `/api/v1` | Base URL used by the frontend API client (`apps/web/src/lib/api.ts`) |
| `VITE_API_PROXY_TARGET` | No | `http://localhost:4000` | Target URL for Vite's `/api` dev server proxy |

### Running Locally

```bash
# Run migrations and seed the database
npm run db:migrate
npm run db:seed

# Start both API (port 4000) and Web (port 5173) via Turborepo
npm run dev
```

---

## 5. Database Architecture & Commands

The PostgreSQL schema is defined in [`packages/db/src/db/schema.ts`](./packages/db/src/db/schema.ts) using Drizzle ORM.

### Tables

| Table | Purpose |
| --- | --- |
| `users` | User credentials (`username`, `password` bcrypt hash) and foreign key to `roles` |
| `roles` | System roles (`Student`, `Lecturer`, `Admin`) |
| `permissions` & `role_permissions` | Granular permission definitions and role-to-permission mappings |
| `students` | Student profile records linking `user_id` to `matric_no` |
| `courses` | Course catalog keyed by canonical `code` slug (`name`, `desc`, `unit`, `semester`, `status`) |
| `course_assignments` | Assigns lecturers/staff (`assignee_id`) to courses |
| `student_enrollments` | Tracks student enrollment (`Ongoing` \| `Completed`) per course |
| `lecture_sessions` | Scheduled/active/completed lecture sessions for a course |
| `attendance_records` | Individual student attendance records per lecture session |
| `attendance_rooms` | Associates lecture sessions with authorized room/device UUIDs |
| `authorized_devices` | Registered user devices (`Laptop` \| `Phone`, unique `uuid`, `status`) |
| `activities` | User and course activity feed entries |
| `audit_logs` | Append-only administrative audit ledger (`actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `metadata`, `ip_address`, `user_agent`) with indexes on `created_at`, `actor_id`, and `(entity_type, entity_id)` |

### Database Scripts

```bash
# Apply SQL migrations from packages/db/drizzle
npm run db:migrate

# Populate deterministic, idempotent seed data (roles, permissions, users, courses, sessions, etc.)
npm run db:seed

# Generate new Drizzle migrations or push schema directly (workspace commands)
npm run db:generate --workspace=@attendiq/db
npm run db:push --workspace=@attendiq/db
```

---

## 6. Modular Architecture & Compile-Time Feature Gating

AttendIQ separates **always-on core infrastructure** from **toggleable domain modules**.

### Core vs. Toggleable Modules

- **Always-on core**: `auth`, `dashboard`, `students`, `profile`, `settings`, `health`
- **Toggleable modules** (defined in [`packages/shared/src/features.ts`](./packages/shared/src/features.ts)):
  - `attendance` — Lecture sessions, attendance marking, and attendance views
  - `courses` — Course catalog, canonical course ID slugs, enrollments, and assignments
  - `devices` — Authorized device management and hardware/IoT telemetry callbacks
  - `schedule` — Class timetables and scheduling
  - `activities` — Activity logs and feeds
  - `reports` — Analytics charts and PDF/XLSX reporting
  - `auditLogs` — Admin-only append-only audit log viewer

### Configuring Modules

Use the CLI generator to write `modules.config.json` and regenerate both `apps/web/src/modules/registry.generated.ts` and `apps/api/src/modules/registry.generated.ts`:

```bash
npm run modules:config -- --all
npm run modules:config -- --none
npm run modules:config -- --only=courses,attendance
npm run modules:config -- --disable=devices,reports,auditLogs
npm run modules:config -- --json='{"courses":true,"attendance":false}'
npm run modules:config   # Interactive prompt
```

### How Compile-Time Enforcement Works

1. **API (`@attendiq/api`)**:
   - [`scripts/generate-api-registry.mjs`](./scripts/generate-api-registry.mjs) generates `apps/api/src/modules/registry.generated.ts` with static imports **only for enabled modules** (each exporting an `ApiModuleManifest`).
   - `apps/api/src/routes/v1/{index,admin.routes,me.routes}.ts` iterate `ENABLED_API_MODULES` and never import individual domain modules directly.
   - During `npm run build`, [`scripts/build-api.mjs`](./scripts/build-api.mjs) bundles `src/server.ts` and `src/app.ts` with **esbuild** (`treeShaking: true`, `packages: "external"`), completely eliminating disabled modules from `apps/api/dist/`, and bakes `apps/api/dist/modules.config.json` for [`apps/api/src/config/features.ts`](./apps/api/src/config/features.ts).
   - [`scripts/check-backend-boundaries.mjs`](./scripts/check-backend-boundaries.mjs) enforces that no core file imports directly from `apps/api/src/modules/*` (except the generated registry in `routes/v1/*`) and no module imports from another module.

2. **Web (`@attendiq/web`)**:
   - [`scripts/generate-web-registry.mjs`](./scripts/generate-web-registry.mjs) generates `apps/web/src/modules/registry.generated.ts` with static imports **only for enabled modules**. Disabled modules are tree-shaken out of the production bundle.
   - `apps/web/vite.config.ts` watches `modules.config.json` during development and triggers a full reload whenever toggles change.
   - Core layouts and pages never import from `apps/web/src/modules/*`. Instead, modules register routes, navigation items, dashboard/profile widgets, course tabs, roster columns, CSV export columns, and notification preferences via `SlotProvider` and `useSlotRegistry()` (`apps/web/src/lib/slots.tsx`).
   - [`scripts/check-frontend-boundaries.mjs`](./scripts/check-frontend-boundaries.mjs) (`npm run lint:boundaries`, also run during `npm run typecheck`) fails CI/builds if any core file imports from `@/modules/*` or if one module imports from another.

For instructions on adding new modules or migrating to DB-backed multi-tenant runtime toggles, see [`docs/feature-toggles-runtime-migration.md`](./docs/feature-toggles-runtime-migration.md).

---

## 7. Authentication & Authorization

Authentication is handled by `@attendiq/api` using signed JWTs stored in HTTP-only cookies:

- **Cookies**: `attendiq_access` (default 1 hour) and `attendiq_refresh` (default 7 days)
- **Password hashing**: `bcrypt`
- **Auth Endpoints** (`/api/v1/auth`):
  - `POST /api/v1/auth/login` — Authenticate with `username` and `password`
  - `POST /api/v1/auth/signup` — Register a new `student` or `staff` account
  - `POST /api/v1/auth/refresh` — Rotate access/refresh cookies using the refresh cookie
  - `POST /api/v1/auth/logout` — Clear auth cookies
  - `GET /api/v1/auth/me` — Hydrate and return the current authenticated `SessionUser`

### Access Control
- **API Middleware** (`apps/api/src/middleware/auth.ts`): `requireAuth`, `requireStudent`, `requireStaffOrAdmin`, and `requireAdmin`.
- **Frontend Route Guards** (`apps/web/src/pages/auth/RouteGuards.tsx`): `RootRedirect`, `StudentPortalGuard`, `AdminPortalGuard`, and `AdminOnlyGuard`.

---

## 8. API Route Structure

All API routes are mounted under `/api` in [`apps/api/src/app.ts`](./apps/api/src/app.ts):

| Base Path | Module Gate | Access | Description |
| --- | --- | --- | --- |
| `/api/health` | Always on | Public | Service health check |
| `/api/v1/auth` | Always on | Public / Auth | Login, signup, refresh, logout, session hydration |
| `/api/v1/dashboard` | Always on | Auth | Core dashboard endpoints |
| `/api/v1/students` | Always on | Auth | Student records |
| `/api/v1/profile` | Always on | Auth | User profile endpoints |
| `/api/v1/me/courses` | `courses` | Student | Student-scoped enrolled courses |
| `/api/v1/courses` | `courses` | Auth | Course catalog and details |
| `/api/v1/attendance` | `attendance` | Auth | Attendance records and marking |
| `/api/v1/device` | `devices` | Auth | User device authorization and management |
| `/api/v1/schedule` | `schedule` | Auth | Student schedule endpoints |
| `/api/v1/activities` | `activities` | Auth | Activity feed endpoints |
| `/api/v1/admin/devices` (telemetry) | `devices` | Hardware callback | IoT/hardware telemetry callback mounted before staff session auth |
| `/api/v1/admin/dashboard` | Always on | Staff / Admin | Admin overview metrics |
| `/api/v1/admin/students` | Always on | Staff / Admin | Student management |
| `/api/v1/admin/profile` | Always on | Staff / Admin | Staff/Admin profile management |
| `/api/v1/admin/courses` | `courses` | Staff / Admin | Course CRUD, assignments, and roster management |
| `/api/v1/admin/attendance` | `attendance` | Staff / Admin | Attendance management |
| `/api/v1/admin/lectureSessions` | `attendance` | Staff / Admin | Lecture session lifecycle |
| `/api/v1/admin/devices` | `devices` | Staff / Admin | Authorized device administration |
| `/api/v1/admin/schedule` | `schedule` | Staff / Admin | Schedule administration |
| `/api/v1/admin/activities` | `activities` | Staff / Admin | Activity log administration |
| `/api/v1/admin/reports` | `reports` | Staff / Admin | Reporting & analytics |
| `/api/v1/admin/audit-logs` | `auditLogs` | Admin only | Append-only audit log queries |

---

## 9. Available Scripts

### Root Scripts (`package.json`)

- `npm run dev` — Starts all workspace dev servers (`@attendiq/api` and `@attendiq/web`) after building dependent packages.
- `npm run dev:api` — Regenerates the API module registry and starts `@attendiq/api` (`tsx watch src/server.ts`).
- `npm run dev:web` — Regenerates the web module registry and starts Vite (`@attendiq/web`).
- `npm run build` — Runs `turbo run build` across `@attendiq/shared`, `@attendiq/db`, `@attendiq/api` (`generate-api-registry.mjs`, `tsc --noEmit`, and `esbuild` via `build-api.mjs`), and `@attendiq/web` (`generate-web-registry.mjs`, `tsc --noEmit`, and `vite build`).
- `npm run build:shared` / `build:db` / `build:api` / `build:web` — Builds a single workspace package/app.
- `npm run start` — Starts the compiled API server (`node dist/server.js`).
- `npm run typecheck` — Runs TypeScript typechecking across all workspaces and executes `npm run lint:boundaries`.
- `npm run lint:boundaries` — Runs both frontend (`check-frontend-boundaries.mjs`) and backend (`check-backend-boundaries.mjs`) module boundary checkers.
- `npm run modules:config` — Generates `modules.config.json` and refreshes both API and Web `registry.generated.ts` files.
- `npm run db:migrate` — Executes Drizzle migrations in `@attendiq/db`.
- `npm run db:seed` — Executes the deterministic idempotent seeder in `@attendiq/db`.

---

## 10. Deployment

The project is configured for **Vercel** via [`vercel.json`](./vercel.json):

1. `npm install` installs all monorepo workspaces.
2. `npx turbo run build` builds `@attendiq/shared`, `@attendiq/db`, `@attendiq/api` (baking `apps/api/dist/modules.config.json`), and `@attendiq/web` (outputting to `apps/web/dist`).
3. Requests matching `/api/(.*)` are rewritten to `/api`, served by the serverless entry point [`api/index.ts`](./api/index.ts), which imports `createApp()` from `apps/api/dist/app`.
4. All non-API requests rewrite to `/index.html` for client-side React Router navigation.
