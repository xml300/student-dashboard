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
   - [`apps/api/src/core/features.ts`](../apps/api/src/core/features.ts) resolves `modules.config.json` / `process.env.MODULES` via `parseModulesEnv`.
   - [`routes/v1/index.ts`](../apps/api/src/routes/v1/index.ts), [`routes/v1/admin.routes.ts`](../apps/api/src/routes/v1/admin.routes.ts), and [`routes/v1/me.routes.ts`](../apps/api/src/routes/v1/me.routes.ts) only mount a domain router when `isModuleEnabled(key)` is `true`.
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
1. Add `"grading"` to `APP_MODULES` and `DEFAULT_MODULES` in `packages/shared/src/features.ts`, plus `scripts/generate-modules-config.mjs`, `scripts/bake-api-modules.mjs`, and `scripts/generate-web-registry.mjs`.
2. Create `apps/api/src/modules/grading/` and mount its routers behind `if (isModuleEnabled("grading"))`.
3. Create `apps/web/src/modules/grading/` with `manifest.ts`, `pages/`, and `widgets/` plugging into existing slots (e.g. `studentCourseTabs`, `adminCourseTabs`, `adminCourseRosterColumns`, `student.dashboard.kpis`). **Zero edits to core pages or `courses` are required.**

---

## 2. Migrating to Runtime Feature Toggles Later

Because `apps/web` already uses `SlotProvider` + `ModuleManifest[]` with lazy-loaded pages and self-fetching widgets, migrating from compile-time `registry.generated.ts` to **live DB-backed / multi-tenant runtime toggles** requires **zero changes to any page, layout, or module**—only 4 localized infrastructure changes:

### Step 1: Add a `feature_flags` (or `school_modules`) Table in `@attendiq/db`
```ts
export const featureFlags = pgTable("feature_flags", {
  id: serial("id").primaryKey(),
  // Optional for multi-tenancy:
  // schoolId: integer("school_id").references(() => schools.id),
  moduleKey: varchar("module_key", { length: 50 }).notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  updatedBy: integer("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

### Step 2: Replace Conditional Mounting with `requireModule(key)` Middleware in `apps/api`
1. Create `apps/api/src/core/middleware/requireModule.ts` backed by a short-TTL cache over `feature_flags` (falling back to `MODULES[key]` if no DB override exists):
   ```ts
   export function requireModule(key: AppModuleKey) {
     return async (req: Request, _res: Response, next: NextFunction) => {
       const enabled = await featureFlagService.isEnabled(key /*, req.schoolId */);
       if (!enabled) {
         throw new ForbiddenError(`Module '${key}' is disabled`);
       }
       next();
     };
   }
   ```
2. Mount all routers unconditionally in `routes/v1/*` behind `requireModule(key)`.
3. Add a Super-Admin endpoint (`PATCH /api/v1/admin/features/:moduleKey`) to flip flags live and invalidate the cache.

### Step 3: Expose `enabledModules: AppModuleKey[]` in `GET /api/v1/auth/me`
Return `enabledModules` alongside `{ user }` in `apps/api/src/modules/auth/auth.routes.ts` (and/or a public `GET /api/v1/config/features` endpoint).

### Step 4: Switch `SlotProvider` in `apps/web/src/App.tsx` from Compile-Time Registry to Runtime Filtering
1. Create a static `apps/web/src/modules/allModules.ts` exporting `ALL_MODULES: readonly ModuleManifest[]` (pages inside each manifest are already `React.lazy(...)`, so disabled modules still ship **0 KB** of page code over the network).
2. In `App.tsx`, filter `ALL_MODULES` using `enabledModules` from `useAuth()` before passing them into `<SlotProvider>`:
   ```tsx
   function RuntimeSlotShell({ children }: { children: React.ReactNode }) {
     const { enabledModules } = useAuth(); // AppModuleKey[] from /api/v1/auth/me
     const activeModules = useMemo(
       () => ALL_MODULES.filter((m) => enabledModules.includes(m.id)),
       [enabledModules]
     );
     return <SlotProvider modules={activeModules}>{children}</SlotProvider>;
   }
   ```
3. Every route, sidebar link, KPI tile, course tab, roster column, CSV export column, and notification toggle updates automatically at runtime with **zero** changes to `pages/`, `layouts/`, or `modules/*`.
