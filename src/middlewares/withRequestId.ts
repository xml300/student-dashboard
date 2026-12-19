import type { Middleware } from "./types";

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `req_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `req_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Ensures every request has an `x-request-id` forwarded to downstream
 * route handlers and echoed on the outgoing response.
 */
export const withRequestId: Middleware = async (ctx, next) => {
  const requestId = ctx.requestId || generateRequestId();
  ctx.requestId = requestId;
  ctx.requestHeaders.set("x-request-id", requestId);

  const response = await next();
  response.headers.set("x-request-id", requestId);
  return response;
};
