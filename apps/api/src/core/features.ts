import {
  APP_MODULES,
  parseModulesEnv,
  type AppModuleKey,
  type ModuleFlagMap,
} from "@attendiq/shared";

/**
 * Boot-time module feature map for Express, parsed from a single JSON env var:
 *   MODULES='{"devices":false,"reports":false}'
 * Any omitted module defaults to enabled (true).
 */
export const MODULES: Readonly<ModuleFlagMap> = parseModulesEnv(
  process.env.MODULES
);

export function isModuleEnabled(key: AppModuleKey): boolean {
  return MODULES[key];
}

export function getEnabledModules(): AppModuleKey[] {
  return APP_MODULES.filter((key) => MODULES[key]);
}
