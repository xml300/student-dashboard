#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const ROOT_CONFIG = path.join(REPO_ROOT, "modules.config.json");
const API_DIST_CONFIG = path.join(
  REPO_ROOT,
  "apps",
  "api",
  "dist",
  "modules.config.json"
);

const APP_MODULES = [
  "attendance",
  "courses",
  "devices",
  "schedule",
  "activities",
  "reports",
  "auditLogs",
];
const VALID_SET = new Set(APP_MODULES);

function resolveModules() {
  let raw = null;
  if (fs.existsSync(ROOT_CONFIG)) {
    raw = fs.readFileSync(ROOT_CONFIG, "utf8");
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

const resolved = resolveModules();
fs.mkdirSync(path.dirname(API_DIST_CONFIG), { recursive: true });
fs.writeFileSync(
  API_DIST_CONFIG,
  `${JSON.stringify(resolved, null, 2)}\n`,
  "utf8"
);
