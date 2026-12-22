#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_SRC = path.resolve(__dirname, "..", "apps", "api", "src");

const IMPORT_RE =
  /(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s+(?:[\s\S]*?\s+from\s+)?|import\s*\(\s*)["']([^"']+)["']/g;

const ALLOWED_REGISTRY_CONSUMERS = new Set([
  "lib/featureFlags.ts",
  "routes/v1/index.ts",
  "routes/v1/admin.routes.ts",
  "routes/v1/me.routes.ts",
]);

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (/\.ts$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

function isSameFolderFile(fileDir, spec) {
  if (!spec.startsWith("./")) return false;
  const rest = spec.slice(2);
  if (!rest || rest.includes("/")) return false;
  const target = path.resolve(fileDir, spec);
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return true;
  for (const ext of [".ts", ".d.ts", ".js", ".mjs", ".cjs", ".json"]) {
    if (fs.existsSync(target + ext) && fs.statSync(target + ext).isFile()) {
      return true;
    }
  }
  return false;
}

const files = walk(API_SRC);
const violations = [];

for (const file of files) {
  const rel = path.relative(API_SRC, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");

  const isRegistry = rel === "modules/registry.generated.ts";
  const moduleMatch = rel.match(/^modules\/([^/]+)\//);
  const currentModule = moduleMatch ? moduleMatch[1] : null;

  let match;
  IMPORT_RE.lastIndex = 0;
  while ((match = IMPORT_RE.exec(content)) !== null) {
    const spec = match[1];
    let resolvedRel = null;

    if (spec.startsWith("@/")) {
      resolvedRel = spec.slice(2);
    } else if (spec.startsWith(".")) {
      const resolved = path.resolve(path.dirname(file), spec);
      resolvedRel = path.relative(API_SRC, resolved).replace(/\\/g, "/");

      if (!isSameFolderFile(path.dirname(file), spec) && !resolvedRel.startsWith("..")) {
        violations.push(
          `${rel}: cross-folder relative import "${spec}" (use "@/${resolvedRel}" instead; "./" is for same-folder files only)`
        );
      }
    } else {
      continue;
    }

    if (!resolvedRel.startsWith("modules/")) continue;

    if (isRegistry) continue;

    if (
      ALLOWED_REGISTRY_CONSUMERS.has(rel) &&
      (resolvedRel === "modules/registry.generated" ||
        resolvedRel === "modules/registry.generated.ts")
    ) {
      continue;
    }

    const targetMatch = resolvedRel.match(/^modules\/([^/]+)(?:\/|$)/);
    if (currentModule && targetMatch && targetMatch[1] === currentModule) {
      continue;
    }

    if (currentModule) {
      violations.push(
        `${rel}: forbidden cross-module import "${spec}" -> ${resolvedRel}`
      );
    } else {
      violations.push(
        `${rel}: forbidden core-to-module import "${spec}" -> ${resolvedRel} (use ENABLED_API_MODULES from @/modules/registry.generated)`
      );
    }
  }
}

if (violations.length > 0) {
  console.error("\nBackend module boundary check FAILED:\n");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  console.error("");
  process.exit(1);
}

console.log(
  `Backend module boundary check passed (${files.length} files scanned, 0 violations).`
);
