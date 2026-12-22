import path from "node:path";
import dotenv from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

console.log(123, process.env.POSTGRES_URL)

export const pool = new Pool({
  connectionString: process.env.POSTGRES_URL || "",
});

declare global {
  var db: ReturnType<typeof drizzle<typeof schema>> | undefined;
}

export const db = global.db ?? drizzle(pool, { schema });
if (process.env.NODE_ENV !== "production") global.db = db;