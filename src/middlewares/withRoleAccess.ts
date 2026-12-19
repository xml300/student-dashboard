import { NextResponse } from "next/server";
import { UserRole } from "@/types/auth";
import type { Middleware } from "./types";

interface RolePolicy {
  homePath: string;
  blockedPagePrefixes: string[];
  blockedApiPrefixes?: string[];
}

const STUDENT_PAGE_PREFIXES = [
  "/dashboard",
  "/courses",
  "/device",
  "/attendance",
  "/profile",
  "/schedule",
  "/settings",
];

const ROLE_POLICIES: Record<UserRole, RolePolicy> = {
  [UserRole.STUDENT]: {
    homePath: "/dashboard",
    blockedPagePrefixes: ["/admin"],
    blockedApiPrefixes: ["/api/v1/admin"],
  },
  [UserRole.LECTURER]: {
    homePath: "/admin",
    blockedPagePrefixes: STUDENT_PAGE_PREFIXES,
  },
  [UserRole.ADMIN]: {
    homePath: "/admin",
    blockedPagePrefixes: STUDENT_PAGE_PREFIXES,
  },
};

/**
 * Enforces declarative role-based route access using `ctx.token.roleId`.
 */
export const withRoleAccess: Middleware = async (ctx, next) => {
  const roleId = ctx.token?.roleId as UserRole | undefined;
  if (!roleId) {
    return next();
  }

  const policy = ROLE_POLICIES[roleId];
  if (!policy) {
    return next();
  }

  const { pathname } = ctx.req.nextUrl;

  if (
    policy.blockedApiPrefixes?.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Forbidden",
          requestId: ctx.requestId,
        },
      },
      { status: 403 }
    );
  }

  const isBlockedPage =
    pathname === "/" ||
    policy.blockedPagePrefixes.some((prefix) => pathname.startsWith(prefix));

  if (isBlockedPage) {
    return NextResponse.redirect(new URL(policy.homePath, ctx.req.url));
  }

  return next();
};
