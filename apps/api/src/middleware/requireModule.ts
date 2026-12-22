import type { NextFunction, Request, Response } from "express";
import { ForbiddenError, type AppModuleKey } from "@attendiq/shared";
import { isModuleEnabled } from "@/lib/featureFlags";

/**
 * Route-level runtime feature guard.
 * Queries the database directly so serverless instances stay immediately consistent.
 */
export function requireModule(key: AppModuleKey) {
  return async (_req: Request, _res: Response, next: NextFunction) => {
    const enabled = await isModuleEnabled(key);
    if (!enabled) {
      throw new ForbiddenError(`Module '${key}' is currently disabled`);
    }
    next();
  };
}
