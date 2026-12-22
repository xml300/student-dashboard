import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const envCandidates = [
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
  path.resolve(__dirname, "../../../../.env"),
  path.resolve(process.cwd(), ".env"),
];

const envPath = envCandidates.find((candidate) => fs.existsSync(candidate));
dotenv.config(envPath ? { path: envPath } : undefined);

const isProd = process.env.NODE_ENV === "production";

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  isProd,
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "attendiq-dev-access-secret-change-in-prod",
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "attendiq-dev-refresh-secret-change-in-prod",
  accessTokenTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS || 60 * 60), // 1 hour
  refreshTokenTtlSeconds: Number(
    process.env.JWT_REFRESH_TTL_SECONDS || 60 * 60 * 24 * 7
  ), // 7 days
  accessCookieName: "attendiq_access",
  refreshCookieName: "attendiq_refresh",
};
