import type { AppModuleKey, ModuleFlagMap } from "@attendiq/shared";

/**
 * Compile-time module feature flags injected by vite.config.ts from the single
 * MODULES (or VITE_MODULES) JSON env var, e.g.:
 *   MODULES='{"devices":false,"reports":false}' npm run build:web
 *
 * Each property is statically replaced with a boolean literal at build time so
 * Vite/Rollup tree-shakes disabled modules out of the production bundle.
 */
export const MODULES: Readonly<ModuleFlagMap> = {
  attendance: __MODULES__.attendance,
  courses: __MODULES__.courses,
  devices: __MODULES__.devices,
  schedule: __MODULES__.schedule,
  activities: __MODULES__.activities,
  reports: __MODULES__.reports,
  auditLogs: __MODULES__.auditLogs,
};

export function isModuleEnabled(key: AppModuleKey): boolean {
  return MODULES[key];
}
