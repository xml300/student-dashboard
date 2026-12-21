import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import { NotFoundError } from "@attendiq/shared";
import { config } from "./core/config";
import "./core/types";
import { requestContext } from "./core/middleware/requestContext";
import { errorHandler } from "./core/middleware/errorHandler";
import { apiRouter } from "./routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin.split(",").map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestContext);

  // All API routes (/api/health, /api/v1/*)
  app.use("/api", apiRouter);

  // 404 fallback for unmatched routes
  app.use((_req, _res, next) => {
    next(new NotFoundError("Route not found"));
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
