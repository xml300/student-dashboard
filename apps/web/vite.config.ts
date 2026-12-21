import fs from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import {
  APP_MODULES,
  parseModulesEnv,
} from "../../packages/shared/src/features";

function readModulesConfigFile(): string | undefined {
  const configPath = path.resolve(__dirname, "../../modules.config.json");
  if (fs.existsSync(configPath)) {
    return fs.readFileSync(configPath, "utf8");
  }
  return undefined;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const rawModules =
    readModulesConfigFile() ??
    process.env.VITE_MODULES ??
    process.env.MODULES ??
    env.VITE_MODULES ??
    env.MODULES;

  const resolvedModules = parseModulesEnv(rawModules);

  // Inject literal boolean defines (__MODULES__.<key>) so Rollup tree-shakes disabled modules
  const moduleDefines = Object.fromEntries(
    APP_MODULES.map((key) => [
      `__MODULES__.${key}`,
      JSON.stringify(resolvedModules[key]),
    ])
  );

  return {
    plugins: [react(), tailwindcss()],
    define: moduleDefines,
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        "@attendiq/shared": path.resolve(
          __dirname,
          "../../packages/shared/src/index.ts"
        ),
      },
    },
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: process.env.VITE_API_PROXY_TARGET || "http://localhost:4000",
          changeOrigin: true,
        },
      },
    },
  };
});
