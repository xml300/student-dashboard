import type { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import type { JWT } from "next-auth/jwt";

export interface MiddlewareContext {
  req: NextRequest;
  event: NextFetchEvent;
  requestId: string;
  requestHeaders: Headers;
  token?: JWT | null;
}

export type NextMiddlewareFn = () => Promise<NextResponse>;

export type Middleware = (
  ctx: MiddlewareContext,
  next: NextMiddlewareFn
) => Promise<NextResponse> | NextResponse;
