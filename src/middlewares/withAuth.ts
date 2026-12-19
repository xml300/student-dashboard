import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import type { Middleware } from "./types";

/**
 * Decodes the NextAuth JWT once and attaches it to `ctx.token`.
 * Unauthenticated requests receive 401 JSON for `/api/v1/*` or a `/login` redirect for pages.
 */
export const withAuth: Middleware = async (ctx, next) => {
  const { pathname } = ctx.req.nextUrl;

  const token = await getToken({
    req: ctx.req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  ctx.token = token;

  if (!token) {
    if (pathname.startsWith("/api/v1")) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Unauthorized",
            requestId: ctx.requestId,
          },
        },
        { status: 401 }
      );
    }

    return NextResponse.redirect(new URL("/login", ctx.req.url));
  }

  return next();
};
