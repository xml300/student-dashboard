import { pool } from "@attendiq/db";
import { logger } from "@attendiq/shared";
import { createApp } from "./app";
import { config } from "@/config";
import { startSessionScheduler } from "@/lib/sessionScheduler";

const app = createApp();
const stopScheduler = startSessionScheduler();

const server = app.listen(config.port, () => {
  logger.info("AttendIQ Express API listening", {
    port: config.port,
    env: config.nodeEnv,
  });
});

async function shutdown(signal: string) {
  logger.info("Shutting down Express API", { signal });
  stopScheduler();
  server.close(async () => {
    try {
      await pool.end();
      logger.info("PostgreSQL pool closed cleanly");
    } catch (err) {
      logger.error("Error closing PostgreSQL pool", { err });
    }
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
