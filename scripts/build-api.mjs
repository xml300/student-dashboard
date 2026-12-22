#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import {
  generateApiRegistry,
  resolveApiModulesConfig,
} from "./generate-api-registry.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const API_DIR = path.join(REPO_ROOT, "apps", "api");
const DIST_DIR = path.join(API_DIR, "dist");

async function main() {
  const { enabledKeys } = generateApiRegistry();
  const resolvedConfig = resolveApiModulesConfig();

  // Clean previous build outputs so disabled modules never linger in dist/
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const result = await build({
    entryPoints: [
      path.join(API_DIR, "src", "server.ts"),
      path.join(API_DIR, "src", "app.ts"),
    ],
    outdir: DIST_DIR,
    tsconfig: path.join(API_DIR, "tsconfig.json"),
    bundle: true,
    treeShaking: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    packages: "external",
    sourcemap: true,
    metafile: true,
    logLevel: "info",
  });

  // Bake resolved modules.config.json into dist/ for runtime inspection in prod/Vercel
  fs.writeFileSync(
    path.join(DIST_DIR, "modules.config.json"),
    `${JSON.stringify(resolvedConfig, null, 2)}\n`,
    "utf8"
  );

  const outputs = Object.entries(result.metafile.outputs)
    .filter(([file]) => file.endsWith(".js"))
    .map(([file, info]) => `${path.basename(file)} (${(info.bytes / 1024).toFixed(1)} KB)`);

  console.log(
    `[esbuild] Bundled @attendiq/api -> ${outputs.join(", ")} | enabled modules: ${enabledKeys.join(", ") || "none"}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
