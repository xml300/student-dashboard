import fs from "node:fs";
import path from "node:path";
import {
  APP_MODULES,
  parseModulesEnv,
  type AppModuleKey,
  type ModuleFlagMap,
} from "@attendiq/shared";

function resolveApiModules(): Readonly<ModuleFlagMap> {
  // 1. Compile-time baked dist/modules.config.json (production / Vercel / esbuild bundle)
  const candidates = [
    path.resolve(__dirname, "./modules.config.json"),
    path.resolve(__dirname, "../modules.config.json"),
    // 2. Repo-root modules.config.json (local dev via tsx)
    path.resolve(__dirname, "../../../../modules.config.json"),
    path.resolve(__dirname, "../../modules.config.json"),
  ];

  for (const configPath of candidates) {
    if (fs.existsSync(configPath)) {
      return parseModulesEnv(fs.readFileSync(configPath, "utf8"));
    }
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
