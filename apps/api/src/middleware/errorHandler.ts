import type { NextFunction, Request, Response } from "express";
import { normalizeError } from "@attendiq/shared";
import { sendError } from "../lib/response";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const appError = normalizeError(err);
  const log = req.log;

  if (appError.isOperational && appError.statusCode < 500) {
    log?.warn("API operational error", {
      status: appError.statusCode,
      code: appError.code,
      errorMessage: appError.message,
    });
  } else {
    log?.error("Unhandled API error", {
      status: appError.statusCode,
      code: appError.code,
      err,
    });
  }

  sendError(res, appError, req.requestId);
}
