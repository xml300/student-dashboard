# Feature Toggles, Modular Slot Architecture & Runtime Migration Guide

This document describes the **compile-time modular plugin architecture** in `attendiq-sms`, how to add new domain modules without cross-feature leakage, and the exact migration path to **DB-backed / multi-tenant runtime feature toggles**.

---

## 1. Current Architecture (Compile-Time Registry + Typed UI Slots)

### Canonical Module Keys
All toggleable modules are registered in [`packages/shared/src/features.ts`](../packages/shared/src/features.ts):

```ts
export const APP_MODULES = [
  "attendance",
  "courses",
  "devices",
  "schedule",
  "activities",
  "reports",
  "auditLogs",
] as const;
```

Core infrastructure (`auth`, `dashboard`, `students`, `profile`, `settings`, `health`) is always enabled.

### Configuring Modules (`modules.config.json`)
Use the CLI generator to configure enabled/disabled modules at the repo root:

```bash
npm run modules:config -- --only=courses
npm run modules:config -- --only=courses,attendance
npm run modules:config -- --none
npm run modules:config -- --all
```

Running `npm run modules:config` writes `modules.config.json` and regenerates `apps/web/src/modules/registry.generated.ts`. You can also pass `MODULES='{"devices":false}'` via environment variables when `modules.config.json` is not present.

### How Enforcement Works Today

1. **Express API (`apps/api`):**
   - **Standard top-level core folders**: `config/`, `middleware/`, `lib/`, `utils/`, `types/`, `routes/` (always-on `health`, `auth`, `dashboard`, `profile`, `students`).
   - **Isolated domain plugins**: `modules/<name>/` (`<name>.routes.ts`, `index.ts` exporting an `ApiModuleManifest`).
   - **Compile-time registry & esbuild tree-shaking**: [`scripts/generate-api-registry.mjs`](../scripts/generate-api-registry.mjs) generates `apps/api/src/modules/registry.generated.ts` containing static imports **only for enabled modules**. [`routes/v1/index.ts`](../apps/api/src/routes/v1/index.ts), [`routes/v1/admin.routes.ts`](../apps/api/src/routes/v1/admin.routes.ts), and [`routes/v1/me.routes.ts`](../apps/api/src/routes/v1/me.routes.ts) mount routes from `ENABLED_API_MODULES`, and [`scripts/build-api.mjs`](../scripts/build-api.mjs) bundles `server.ts` and `app.ts` via **esbuild** so disabled modules are 100% tree-shaken out of `dist/`.
   - **Automated boundary guardrail**: [`scripts/check-backend-boundaries.mjs`](../scripts/check-backend-boundaries.mjs) (part of `npm run lint:boundaries`) fails if any core file imports from `modules/*` (except `registry.generated`) or if any module imports from another module.
   - Core endpoints (`dashboard`, `profile`) and `courses` endpoints return **pure domain data only**. Each toggleable module exposes its own self-fetching widget/summary endpoints (Option A).

2. **React + Vite SPA (`apps/web`):**
   - **Standard top-level core folders**: `components/`, `layouts/`, `pages/`, `hooks/`, `lib/`, `utils/`, `styles/`.
   - **Isolated domain plugins**: `modules/<name>/` (`manifest.ts`, `pages/`, `widgets/`, `components/`).
   - **Compile-time registry**: [`scripts/generate-web-registry.mjs`](../scripts/generate-web-registry.mjs) (hooked into `vite.config.ts` and `npm run typecheck`/`build`) generates `apps/web/src/modules/registry.generated.ts` containing static imports **only for enabled modules**. Disabled modules are never imported and are 100% tree-shaken out of `dist/`.
   - **Inversion of Control via Typed Slots** ([`apps/web/src/lib/slots.tsx`](../apps/web/src/lib/slots.tsx)):
     - `App.tsx`, `Sidebar.tsx`, `AdminSidebar.tsx`, `AdminShell.tsx`, and core pages (`StudentDashboardPage`, `AdminOverviewPage`, `StudentProfilePage`, `AdminProfilePage`, `StudentSettingsPage`, `AdminSettingsPage`) **never import from `modules/*`** and **never write `if (MODULES.x)` checks**.
     - Host pages render `<Slot name="..." context={...} />` or read `useSlotRegistry()` (routes, nav items, course tabs, roster columns, CSV export columns, notification preferences).
   - **Automated boundary guardrail**: `npm run lint:boundaries` ([`scripts/check-frontend-boundaries.mjs`](../scripts/check-frontend-boundaries.mjs)) fails if any core file imports from `@/modules/*` or if any module imports from another module.

### Adding a New Module (e.g. `grading` or `accounting`)
1. Add `"grading"` to `APP_MODULES` and `DEFAULT_MODULES` in `packages/shared/src/features.ts`, plus `scripts/generate-modules-config.mjs`, `scripts/generate-api-registry.mjs`, and `scripts/generate-web-registry.mjs`.
2. Create `apps/api/src/modules/grading/` exporting `gradingModule: ApiModuleManifest` in `index.ts`. **Zero edits to `routes/v1/*` are required.**
3. Create `apps/web/src/modules/grading/` with `manifest.ts`, `pages/`, and `widgets/` plugging into existing slots (e.g. `studentCourseTabs`, `adminCourseTabs`, `adminCourseRosterColumns`, `student.dashboard.kpis`). **Zero edits to core pages or `courses` are required.**

---

## 2. Hybrid Runtime Feature Toggles (Implemented)

`attendiq-sms` runs in **hybrid mode**: compile-time `modules.config.json` / `registry.generated.ts` acts as the hard build-time ceiling (excluded modules are still 100% tree-shaken out of `dist/`), while all compiled-in modules can be toggled live at runtime via PostgreSQL.

### How Runtime Toggles Work

1. **Database (`@attendiq/db`):**
   - `feature_flags` table in `packages/db/src/db/schema.ts` (`module_key` unique, `enabled`, `updated_by`, `created_at`, `updated_at`) with the `FeatureFlags` model in `packages/db/src/models/feature-flags.ts`.
   - Missing rows default to `enabled = true` (when compiled in).

2. **Express API (`apps/api`):**
   - `apps/api/src/lib/featureFlags.ts` performs direct DB lookups (no stale cache across Vercel serverless instances) combined with the compile-time `ENABLED_API_MODULES` ceiling.
   - `apps/api/src/middleware/requireModule.ts` guards every module mount in `routes/v1/index.ts`, `routes/v1/admin.routes.ts` (including `adminPublic`), and `routes/v1/me.routes.ts`, returning `403 Forbidden` when disabled.
   - `apps/api/src/routes/v1/features.routes.ts` exposes Admin-only `GET /api/v1/admin/features` and `PATCH /api/v1/admin/features/:moduleKey` (which also records an `audit_logs` entry).
   - `POST /api/v1/auth/login`, `POST /api/v1/auth/signup`, `POST /api/v1/auth/refresh`, and `GET /api/v1/auth/me` return `enabledModules: AppModuleKey[]`.

3. **React + Vite SPA (`apps/web`):**
   - `AuthProvider` (`apps/web/src/lib/auth.tsx`) hydrates `enabledModules` from auth responses and exposes `setEnabledModules` for instant updates.
   - `RuntimeSlotShell` in `apps/web/src/App.tsx` filters `ENABLED_MODULES` by `enabledModules` before passing them to `<SlotProvider>`, so routes, sidebar items, KPI tiles, tabs, and widgets update live without a reload.
   - Admins manage toggles at `/admin/features` (`apps/web/src/pages/admin/AdminFeaturesPage.tsx`).
