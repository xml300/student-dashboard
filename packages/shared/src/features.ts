export const APP_MODULES = [
  "attendance",
  "courses",
  "devices",
  "schedule",
  "activities",
  "reports",
  "auditLogs",
] as const;

export type AppModuleKey = (typeof APP_MODULES)[number];

export type ModuleFlagMap = Record<AppModuleKey, boolean>;

export const DEFAULT_MODULES: Readonly<ModuleFlagMap> = Object.freeze({
  attendance: true,
  courses: true,
  devices: true,
  schedule: true,
  activities: true,
  reports: true,
  auditLogs: true,
});

const VALID_MODULE_SET = new Set<string>(APP_MODULES);

/**
 * Parses a JSON object env var (e.g. MODULES='{"devices":false,"reports":false}')
 * and merges it onto DEFAULT_MODULES. Throws early on invalid JSON, unknown keys,
 * or non-boolean values so misconfigurations are caught at build/boot time.
 */
export function parseModulesEnv(raw?: string): Readonly<ModuleFlagMap> {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_MODULES;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Invalid MODULES JSON in environment: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(
      'MODULES environment variable must be a JSON object, e.g. {"devices":false}'
    );
  }

  const merged: ModuleFlagMap = { ...DEFAULT_MODULES };

  for (const [key, value] of Object.entries(
    parsed as Record<string, unknown>
  )) {
    if (!VALID_MODULE_SET.has(key)) {
      throw new Error(
        `Unknown module key "${key}" in MODULES env. Valid keys: ${APP_MODULES.join(", ")}`
      );
    }
    if (typeof value !== "boolean") {
      throw new Error(
        `Module "${key}" in MODULES env must be a boolean (got ${typeof value})`
      );
    }
    merged[key as AppModuleKey] = value;
  }

  return Object.freeze(merged);
}
