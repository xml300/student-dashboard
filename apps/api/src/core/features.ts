import fs from "node:fs";
import path from "node:path";
import {
  APP_MODULES,
  parseModulesEnv,
  type AppModuleKey,
  type ModuleFlagMap,
} from "@attendiq/shared";

function resolveApiModules(): Readonly<ModuleFlagMap> {
  // 1. Compile-time baked dist/modules.config.json (production / Vercel)
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const baked = require("../modules.config.json");
    return parseModulesEnv(JSON.stringify(baked));
  } catch {
    // Not running from built dist (e.g. tsx dev)
  }

  // 2. Repo-root modules.config.json (local dev)
  const rootConfigPath = path.resolve(
    __dirname,
    "../../../../modules.config.json"
  );
  if (fs.existsSync(rootConfigPath)) {
    return parseModulesEnv(fs.readFileSync(rootConfigPath, "utf8"));
  }

  // 3. Fallback to MODULES env var or all-enabled defaults
  return parseModulesEnv(process.env.MODULES);
}

/**
 * Compile-time module feature map for Express, resolved from modules.config.json
 * (baked into dist/modules.config.json at build time) with fallback to MODULES env.
 */
export const MODULES: Readonly<ModuleFlagMap> = resolveApiModules();

export function isModuleEnabled(key: AppModuleKey): boolean {
  return MODULES[key];
}

export function getEnabledModules(): AppModuleKey[] {
  return APP_MODULES.filter((key) => MODULES[key]);
}
