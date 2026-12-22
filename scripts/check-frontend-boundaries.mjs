#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_SRC = path.resolve(__dirname, "..", "apps", "web", "src");

const IMPORT_RE =
  /(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s+(?:[\s\S]*?\s+from\s+)?|import\s*\(\s*)["']([^"']+)["']/g;

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

const files = walk(WEB_SRC);
const violations = [];

for (const file of files) {
  const rel = path.relative(WEB_SRC, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");

  if (/\b__MODULES__\b/.test(content)) {
    violations.push(`${rel}: forbidden reference to __MODULES__`);
  }

  const isRegistry = rel === "modules/registry.generated.ts";
  const isEntry = rel === "App.tsx" || rel === "main.tsx";
  const moduleMatch = rel.match(/^modules\/([^/]+)\//);
  const currentModule = moduleMatch ? moduleMatch[1] : null;

  let match;
  IMPORT_RE.lastIndex = 0;
  while ((match = IMPORT_RE.exec(content)) !== null) {
    const spec = match[1];

    if (spec === "@/lib/features" || spec.endsWith("/lib/features")) {
      violations.push(
        `${rel}: forbidden import "${spec}" (use SlotProvider / useSlotRegistry instead)`
      );
      continue;
    }

    if (spec.startsWith("@/modules/")) {
      if (isRegistry) continue;
      if (isEntry && spec === "@/modules/registry.generated") continue;
      if (currentModule && spec.startsWith(`@/modules/${currentModule}/`)) {
        continue;
      }
      violations.push(
        `${rel}: forbidden cross-boundary module import "${spec}"`
      );
      continue;
    }

    if (currentModule && spec.startsWith(".")) {
      const resolved = path.resolve(path.dirname(file), spec);
      const resolvedRel = path.relative(WEB_SRC, resolved).replace(/\\/g, "/");
      const targetMatch = resolvedRel.match(/^modules\/([^/]+)(?:\/|$)/);
      if (targetMatch && targetMatch[1] !== currentModule) {
        violations.push(
          `${rel}: forbidden cross-module relative import "${spec}" -> modules/${targetMatch[1]}`
        );
      }
    }
  }
}

if (violations.length > 0) {
  console.error("\nFrontend module boundary check FAILED:\n");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  console.error("");
  process.exit(1);
}

console.log(
  `Frontend module boundary check passed (${files.length} files scanned, 0 violations).`
);
