import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import type { Middleware, MiddlewareContext } from "./types";

/**
 * Composes an ordered list of Express/Koa-style `(ctx, next)` middlewares
 * into a single Next.js Edge middleware handler.
 */
export function createMiddlewareChain(middlewares: Middleware[]) {
  return async (
    req: NextRequest,
    event: NextFetchEvent
  ): Promise<NextResponse> => {
    const ctx: MiddlewareContext = {
      req,
      event,
      requestId: req.headers.get("x-request-id") || "",
      requestHeaders: new Headers(req.headers),
    };

    let lastIndex = -1;

    const dispatch = async (index: number): Promise<NextResponse> => {
      if (index <= lastIndex) {
        throw new Error("Middleware called next() multiple times");
      }
      lastIndex = index;

      const fn = middlewares[index];
      if (!fn) {
        return NextResponse.next({
          request: { headers: ctx.requestHeaders },
        });
      }

      return await fn(ctx, () => dispatch(index + 1));
    };

    return dispatch(0);
  };
}
