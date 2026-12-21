# Feature Toggles & Runtime Migration Guide

This document describes the **compile/boot-time module toggle system** currently implemented in `attendiq-sms`, and the exact migration path to **DB-backed / multi-tenant runtime feature toggles** when the platform scales to multiple schools or requires live toggling without restarts.

---

## 1. Current Architecture (Compile-Time / Boot-Time)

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

### Environment Variable (`MODULES`)

All modules default to **enabled (`true`)**. Pass a single JSON object in `MODULES` (or `VITE_MODULES` to override the frontend build separately) containing only the overrides you want:

```bash
MODULES='{"devices":false,"reports":false}'
```

- Unknown keys (e.g. `{"devces":false}`), non-boolean values, or malformed JSON **fail fast** at build/boot time via [`parseModulesEnv`](../packages/shared/src/features.ts).

### How Enforcement Works Today

1. **Express API (`apps/api`):**
   - [`apps/api/src/core/features.ts`](../apps/api/src/core/features.ts) parses `process.env.MODULES` via `parseModulesEnv` at startup into a frozen `MODULES` map.
   - [`routes/v1/index.ts`](../apps/api/src/routes/v1/index.ts), [`routes/v1/admin.routes.ts`](../apps/api/src/routes/v1/admin.routes.ts), and [`routes/v1/me.routes.ts`](../apps/api/src/routes/v1/me.routes.ts) only mount a domain router when `isModuleEnabled(key)` is `true`.
2. **React + Vite SPA (`apps/web`):**
   - [`apps/web/vite.config.ts`](../apps/web/vite.config.ts) parses `VITE_MODULES ?? MODULES` in Node at build time and injects literal compile-time booleans (`__MODULES__.<key>`) via Vite's `define`.
   - [`apps/web/src/App.tsx`](../apps/web/src/App.tsx) guards each module's routes with `MODULES.<key>` and uses `React.lazy(...)` so Vite/Rollup tree-shakes disabled modules completely out of `dist/`.
   - [`Sidebar.tsx`](../apps/web/src/components/Sidebar.tsx) and [`AdminSidebar.tsx`](../apps/web/src/components/admin/AdminSidebar.tsx) filter navigation links using `isModuleEnabled(item.module)`.

### Example: Building & Running Without Devices & Reports
```bash
MODULES='{"devices":false,"reports":false}' npm run build:web
MODULES='{"devices":false,"reports":false}' npm start
```

### Adding a New Module (e.g. `accounting`)
1. Add `"accounting"` to `APP_MODULES` and `DEFAULT_MODULES` in `packages/shared/src/features.ts`.
2. Add `accounting: __MODULES__.accounting` to `apps/web/src/lib/features.ts` (`apps/api/src/core/features.ts` and `vite.config.ts` pick it up automatically!).
3. Mount its routers behind `if (isModuleEnabled("accounting"))` in `apps/api/src/routes/v1/*`, lazy-load its pages behind `MODULES.accounting` in `apps/web/src/App.tsx`, and tag its sidebar links with `module: "accounting"`.

---

## 2. Migrating to Runtime Feature Toggles Later

Because all module checks already go through `AppModuleKey`, `routes/v1/*`, `React.lazy` in `App.tsx`, and `Sidebar`/`AdminSidebar`, migrating to **live runtime toggles** (global or per-school multi-tenant) requires only **4 localized changes**:

### Step 1: Add a `feature_flags` (or `school_modules`) Table in `@attendiq/db`
```ts
export const featureFlags = pgTable("feature_flags", {
  id: serial("id").primaryKey(),
  // Optional when you introduce multi-tenancy:
  // schoolId: integer("school_id").references(() => schools.id),
  moduleKey: varchar("module_key", { length: 50 }).notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  updatedBy: integer("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

### Step 2: Replace Conditional Mounting with `requireModule(key)` Middleware in `apps/api`
Instead of `if (isModuleEnabled("accounting")) router.use(...)` at boot time:

1. Create `apps/api/src/core/middleware/requireModule.ts` backed by a short-TTL in-memory (or Redis) cache over `feature_flags` (falling back to `MODULES[key]` if no DB override exists):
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
2. Mount **all** routers unconditionally in `routes/v1/*` with `requireModule(key)` in front:
   ```ts
   adminV1Router.use("/accounting", requireModule("accounting"), accountingAdminRouter);
   ```
3. Add a Super-Admin endpoint (`PATCH /api/v1/admin/features/:moduleKey`) to flip flags live and invalidate the cache.

### Step 3: Expose `enabledModules` in `GET /api/v1/auth/me`
Return `enabledModules: AppModuleKey[]` alongside `{ user }` in `apps/api/src/modules/auth/auth.routes.ts` (and/or a public `GET /api/v1/config/features` endpoint).

### Step 4: Switch `apps/web` from Static `MODULES` to `useFeatures()` Context
1. Store `enabledModules` in `AuthProvider` (or a dedicated `FeaturesProvider`) hydrated from `/api/v1/auth/me`.
2. Replace `isModuleEnabled(item.module)` in `Sidebar.tsx` and `AdminSidebar.tsx` with `useFeatures().isEnabled(item.module)`.
3. Keep `React.lazy(...)` in `App.tsx`, and replace `{MODULES.accounting && <Route ... />}` with a `<RequireModule module="accounting">` wrapper around each route element.
   - **Result:** Disabled modules still ship **0 KB** over the network (Vite only fetches lazy chunks when navigated to), while Super-Admins can toggle modules on/off instantaneously per school without rebuilding or restarting.
