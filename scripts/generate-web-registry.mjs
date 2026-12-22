import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const ROOT_CONFIG = path.join(REPO_ROOT, "modules.config.json");
const OUT_FILE = path.join(
  REPO_ROOT,
  "apps",
  "web",
  "src",
  "modules",
  "registry.generated.ts"
);

/**
 * Maps canonical AppModuleKey -> { dir, exportName } in apps/web/src/modules/
 */
const MODULE_MAP = {
  courses: { dir: "courses", exportName: "coursesManifest" },
  attendance: { dir: "attendance", exportName: "attendanceManifest" },
  devices: { dir: "devices", exportName: "devicesManifest" },
  schedule: { dir: "schedule", exportName: "scheduleManifest" },
  activities: { dir: "activities", exportName: "activitiesManifest" },
  reports: { dir: "reports", exportName: "reportsManifest" },
  auditLogs: { dir: "audit-logs", exportName: "auditLogsManifest" },
};

const APP_MODULES = Object.keys(MODULE_MAP);
const VALID_SET = new Set(APP_MODULES);

export function resolveModulesConfig() {
  let raw = null;
  if (fs.existsSync(ROOT_CONFIG)) {
    raw = fs.readFileSync(ROOT_CONFIG, "utf8");
  } else if (process.env.VITE_MODULES && process.env.VITE_MODULES.trim().length > 0) {
    raw = process.env.VITE_MODULES;
  } else if (process.env.MODULES && process.env.MODULES.trim().length > 0) {
    raw = process.env.MODULES;
  }

  const merged = Object.fromEntries(APP_MODULES.map((m) => [m, true]));
  if (!raw) return merged;

  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("modules.config.json must be a JSON object");
  }
  for (const [k, v] of Object.entries(parsed)) {
    if (!VALID_SET.has(k)) {
      throw new Error(
        `Unknown module key "${k}" in modules config. Valid keys: ${APP_MODULES.join(", ")}`
      );
    }
    if (typeof v !== "boolean") {
      throw new Error(`Module "${k}" must be a boolean`);
    }
    merged[k] = v;
  }
  return merged;
}

export function generateWebRegistry() {
  const resolved = resolveModulesConfig();
  const enabledKeys = APP_MODULES.filter((key) => resolved[key]);

  const imports = enabledKeys.map((key) => {
    const { dir, exportName } = MODULE_MAP[key];
    return `import { ${exportName} } from "@/modules/${dir}/manifest";`;
  });

  const entries = enabledKeys.map((key) => `  ${MODULE_MAP[key].exportName},`);

  const content = [
    "// AUTO-GENERATED from modules.config.json — DO NOT EDIT",
    'import type { ModuleManifest } from "@/lib/moduleTypes";',
    ...imports,
    "",
    "export const ENABLED_MODULES: readonly ModuleManifest[] = [",
    ...entries,
    "];",
    "",
  ].join("\n");

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  const existing = fs.existsSync(OUT_FILE)
    ? fs.readFileSync(OUT_FILE, "utf8")
    : null;
  if (existing !== content) {
    fs.writeFileSync(OUT_FILE, content, "utf8");
  }
  return { outFile: OUT_FILE, enabledKeys };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  generateWebRegistry();
}
