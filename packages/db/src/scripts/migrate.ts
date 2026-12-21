import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "..";
import { logger } from "@attendiq/shared";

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
