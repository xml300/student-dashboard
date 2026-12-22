import path from "node:path";
import dotenv from "dotenv";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "..";
import { logger } from "@attendiq/shared";

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

async function main() {
  logger.info("Running migrations...");
  await migrate(db, { migrationsFolder: "drizzle" });
  logger.info("Migrations finished.");
  process.exit(0);
}

main().catch((err) => {
  logger.error("Migration failed", { err });
  process.exit(1);
});
