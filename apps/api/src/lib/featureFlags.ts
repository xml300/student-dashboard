import { FeatureFlags } from "@attendiq/db";
import {
  APP_MODULES,
  APP_MODULE_METADATA,
  BadRequestError,
  type AppModuleKey,
  type FeatureFlagItem,
} from "@attendiq/shared";
import { ENABLED_API_MODULES } from "@/modules/registry.generated";

const COMPILED_MODULE_SET = new Set<AppModuleKey>(
  ENABLED_API_MODULES.map((mod) => mod.id)
);

export function isCompiledIn(key: AppModuleKey): boolean {
  return COMPILED_MODULE_SET.has(key);
}

/**
 * Checks whether a module is currently enabled (hybrid mode):
 * 1. Must be compiled into the build (compile-time ceiling).
 * 2. Direct DB lookup in `feature_flags` (defaults to `true` when no row exists).
 */
export async function isModuleEnabled(key: AppModuleKey): Promise<boolean> {
  if (!COMPILED_MODULE_SET.has(key)) {
    return false;
  }
  const row = await FeatureFlags.getByKey(key);
  return row ? row.enabled : true;
}

/**
 * Returns the list of all modules currently active at runtime.
 */
export async function getEnabledModules(): Promise<AppModuleKey[]> {
  const rows = await FeatureFlags.getAll();
  const dbState = new Map<string, boolean>(
    rows.map((row) => [row.moduleKey, row.enabled])
  );

  return APP_MODULES.filter((key) => {
    if (!COMPILED_MODULE_SET.has(key)) return false;
    return dbState.get(key) ?? true;
  });
}

/**
 * Returns detailed metadata and state for all canonical modules (for the Admin UI).
 */
export async function listFeatureFlags(): Promise<FeatureFlagItem[]> {
  const rows = await FeatureFlags.getAll();
  const rowByKey = new Map(rows.map((row) => [row.moduleKey, row]));

  return APP_MODULES.map((key) => {
    const compiledIn = COMPILED_MODULE_SET.has(key);
    const row = rowByKey.get(key);
    const meta = APP_MODULE_METADATA[key];

    return {
      key,
      label: meta.label,
      description: meta.description,
      compiledIn,
      enabled: compiledIn ? (row?.enabled ?? true) : false,
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
      updatedBy:
        row?.updatedBy !== null && row?.updatedBy !== undefined
          ? {
              id: row.updatedBy,
              username: row.updatedByUsername ?? `User #${row.updatedBy}`,
            }
          : null,
    };
  });
}

/**
 * Updates a module's runtime toggle in Postgres.
 * Rejects attempts to enable a module that was excluded at compile time.
 */
export async function setModuleEnabled(
  key: AppModuleKey,
  enabled: boolean,
  updatedBy: number
): Promise<FeatureFlagItem> {
  if (!COMPILED_MODULE_SET.has(key) && enabled) {
    throw new BadRequestError(
      `Module '${key}' is disabled at build time and cannot be enabled at runtime.`
    );
  }

  await FeatureFlags.setEnabled(key, enabled, updatedBy);

  const all = await listFeatureFlags();
  const item = all.find((f) => f.key === key);
  if (!item) {
    throw new BadRequestError(`Unknown module '${key}'`);
  }
  return item;
}
