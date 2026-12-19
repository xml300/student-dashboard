import { NextResponse } from "next/server";
import type { Middleware } from "./types";

const PUBLIC_PREFIXES = ["/api/auth", "/api/health"];

/**
 * Allows public routes to bypass auth and role guards immediately.
 */
export const withPublicRoutes: Middleware = async (ctx, next) => {
  const { pathname } = ctx.req.nextUrl;

  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next({
      request: { headers: ctx.requestHeaders },
    });
  }

  return next();
};
