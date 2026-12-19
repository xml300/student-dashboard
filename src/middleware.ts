import { createMiddlewareChain } from "@/middlewares/chain";
import { withRequestId } from "@/middlewares/withRequestId";
import { withPublicRoutes } from "@/middlewares/withPublicRoutes";
import { withAuth } from "@/middlewares/withAuth";
import { withRoleAccess } from "@/middlewares/withRoleAccess";

export const middleware = createMiddlewareChain([
  withRequestId,
  withPublicRoutes,
  withAuth,
  withRoleAccess,
]);

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|login|signup).*)"],
};
