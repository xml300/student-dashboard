import { NextRequest, NextResponse } from "next/server";
import { logger, type Logger } from "@/lib/logger";
import { normalizeError } from "./errors";
import { apiError } from "./response";

export interface RouteContext<
  TParams extends Record<string, string> = Record<string, string>,
> {
  params: Promise<TParams>;
}

export interface ApiHandlerContext<
  TParams extends Record<string, string> = Record<string, string>,
> {
  params: Promise<TParams>;
  requestId: string;
  log: Logger;
}

export type ApiRouteHandler<
  TParams extends Record<string, string> = Record<string, string>,
> = (
  req: NextRequest,
  ctx: ApiHandlerContext<TParams>
) => Promise<NextResponse | Response> | NextResponse | Response;

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `req_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `req_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Express-style error-catching factory for Next.js App Router handlers.
 * Eliminates per-route try/catch blocks, attaches a requestId and contextual logger,
 * and formats all thrown errors into the standard ApiErrorResponse shape.
 */
export function createApiHandler<
  TParams extends Record<string, string> = Record<string, string>,
>(handler: ApiRouteHandler<TParams>) {
  return async (
    req: NextRequest,
    context: RouteContext<TParams>
  ): Promise<NextResponse | Response> => {
    const requestId = req.headers.get("x-request-id") || generateRequestId();
    const startedAt = Date.now();
    const path = req.nextUrl?.pathname ?? new URL(req.url).pathname;

    const log = logger.child({
      requestId,
      method: req.method,
      path,
    });

    try {
      const params = (context?.params ??
        Promise.resolve({})) as Promise<TParams>;

      const response = await handler(req, { params, requestId, log });

      response.headers.set("x-request-id", requestId);
      log.debug("API request completed", {
        status: response.status,
        durationMs: Date.now() - startedAt,
      });

      return response;
    } catch (err) {
      const appError = normalizeError(err);
      const durationMs = Date.now() - startedAt;

      if (appError.isOperational && appError.statusCode < 500) {
        log.warn("API operational error", {
          status: appError.statusCode,
          code: appError.code,
          errorMessage: appError.message,
          durationMs,
        });
      } else {
        log.error("Unhandled API error", {
          status: appError.statusCode,
          code: appError.code,
          durationMs,
          err,
        });
      }

      return apiError(appError, requestId);
    }
  };
}

export * from "./errors";
export * from "./response";
