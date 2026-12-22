#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { fileURLToPath } from "node:url";
import { generateWebRegistry } from "./generate-web-registry.mjs";
import { generateApiRegistry } from "./generate-api-registry.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_OUT = path.join(REPO_ROOT, "modules.config.json");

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

function printUsage() {
  console.log(`
Usage: npm run modules:config -- [options]

Generates a gitignored modules.config.json at the repo root for compile-time
module gating across @attendiq/web and @attendiq/api.

Available modules:
  ${APP_MODULES.join(", ")}

Options:
  --all                     Enable all modules
  --none                    Disable all modules
  --only=a,b                Enable only the listed modules (disable all others)
  --enable=a,b              Enable the listed modules
  --disable=a,b             Disable the listed modules
  --json='<json>'           Merge a raw JSON object onto defaults
  --out=<path>              Output file path (default: modules.config.json)
  --help, -h                Show this help message

Examples:
  npm run modules:config -- --none
  npm run modules:config -- --only=courses,attendance
  npm run modules:config -- --disable=devices,reports,auditLogs
  npm run modules:config    (interactive prompt when run in a terminal)
`);
}

function parseList(raw, flagName) {
  const items = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const key of items) {
    if (!VALID_SET.has(key)) {
      console.error(
        `Unknown module "${key}" in ${flagName}. Valid modules: ${APP_MODULES.join(", ")}`
      );
      process.exit(1);
    }
  }
  return items;
}

function makeAll(value) {
  return Object.fromEntries(APP_MODULES.map((m) => [m, value]));
}

async function runInteractive(initial) {
  const rl = readline.createInterface({ input, output });
  const result = { ...initial };
  console.log("\nConfigure AttendIQ compile-time modules (y/n):\n");
  try {
    for (const mod of APP_MODULES) {
      const def = result[mod] ? "Y/n" : "y/N";
      const answer = (await rl.question(`  Enable ${mod}? [${def}]: `))
        .trim()
        .toLowerCase();
      if (answer === "y" || answer === "yes") result[mod] = true;
      else if (answer === "n" || answer === "no") result[mod] = false;
    }
  } finally {
    rl.close();
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  let outPath = DEFAULT_OUT;
  let config = makeAll(true);
  let hasFlag = false;

  for (const arg of args) {
    if (arg === "--help" || arg === "-h") {
      printUsage();
      return;
    }
    if (arg === "--all") {
      config = makeAll(true);
      hasFlag = true;
    } else if (arg === "--none") {
      config = makeAll(false);
      hasFlag = true;
    } else if (arg.startsWith("--only=")) {
      const enabled = new Set(parseList(arg.slice("--only=".length), "--only"));
      config = Object.fromEntries(APP_MODULES.map((m) => [m, enabled.has(m)]));
      hasFlag = true;
    } else if (arg.startsWith("--enable=")) {
      for (const m of parseList(arg.slice("--enable=".length), "--enable")) {
        config[m] = true;
      }
      hasFlag = true;
    } else if (arg.startsWith("--disable=")) {
      for (const m of parseList(arg.slice("--disable=".length), "--disable")) {
        config[m] = false;
      }
      hasFlag = true;
    } else if (arg.startsWith("--json=")) {
      const parsed = JSON.parse(arg.slice("--json=".length));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        console.error("--json must be a JSON object");
        process.exit(1);
      }
      for (const [k, v] of Object.entries(parsed)) {
        if (!VALID_SET.has(k)) {
          console.error(
            `Unknown module "${k}" in --json. Valid modules: ${APP_MODULES.join(", ")}`
          );
          process.exit(1);
        }
        if (typeof v !== "boolean") {
          console.error(`Module "${k}" must be a boolean`);
          process.exit(1);
        }
        config[k] = v;
      }
      hasFlag = true;
    } else if (arg.startsWith("--out=")) {
      outPath = path.resolve(process.cwd(), arg.slice("--out=".length));
    } else {
      console.error(`Unknown argument: ${arg}`);
      printUsage();
      process.exit(1);
    }
  }

  if (!hasFlag) {
    if (input.isTTY) {
      let existing = config;
      if (fs.existsSync(outPath)) {
        try {
          existing = { ...config, ...JSON.parse(fs.readFileSync(outPath, "utf8")) };
        } catch {
          // ignore malformed existing file
        }
      }
      config = await runInteractive(existing);
    } else {
      printUsage();
      process.exit(1);
    }
  }

  fs.writeFileSync(outPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  if (path.resolve(outPath) === path.resolve(DEFAULT_OUT)) {
    generateWebRegistry();
    generateApiRegistry();
  }
  const enabledList = APP_MODULES.filter((m) => config[m]);
  const disabledList = APP_MODULES.filter((m) => !config[m]);

  console.log(`\nWrote ${path.relative(REPO_ROOT, outPath) || outPath}`);
  console.log(`  Enabled (${enabledList.length}):  ${enabledList.join(", ") || "none"}`);
  console.log(`  Disabled (${disabledList.length}): ${disabledList.join(", ") || "none"}\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
