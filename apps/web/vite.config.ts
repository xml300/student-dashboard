import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { generateWebRegistry } from "../../scripts/generate-web-registry.mjs";

function moduleRegistryPlugin(): Plugin {
  const configPath = path.resolve(__dirname, "../../modules.config.json");
  return {
    name: "attendiq-module-registry",
    buildStart() {
      generateWebRegistry();
    },
    configureServer(server) {
      generateWebRegistry();
      if (fs.existsSync(configPath)) {
        server.watcher.add(configPath);
      }
      server.watcher.on("change", (changed) => {
        if (path.resolve(changed) === configPath) {
          generateWebRegistry();
          server.ws.send({ type: "full-reload" });
        }
      });
    },
  };
}

export default defineConfig(() => {
  generateWebRegistry();

  return {
    plugins: [moduleRegistryPlugin(), react(), tailwindcss()],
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
