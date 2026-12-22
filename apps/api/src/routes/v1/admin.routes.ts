import { Router } from "express";
import { ENABLED_API_MODULES } from "@/modules/registry.generated";
import { requireAdmin, requireStaffOrAdmin } from "@/middleware/auth";
import { requireModule } from "@/middleware/requireModule";
import { adminDashboardRouter } from "./dashboard.routes";
import { adminStudentsRouter } from "./students.routes";
import { adminProfileRouter } from "./profile.routes";
import { adminFeaturesRouter } from "./features.routes";

export const adminV1Router = Router();

// Hardware/IoT telemetry callbacks mounted before staff session auth
for (const mod of ENABLED_API_MODULES) {
  if (!mod.adminPublic) continue;
  for (const mount of mod.adminPublic) {
    adminV1Router.use(mount.path, requireModule(mod.id), mount.router);
  }
}

// All remaining /api/v1/admin/* routes inherit staff/admin auth once here
adminV1Router.use(requireStaffOrAdmin);

// Core admin routes (always enabled)
adminV1Router.use("/dashboard", adminDashboardRouter);
adminV1Router.use("/students", adminStudentsRouter);
adminV1Router.use("/profile", adminProfileRouter);
adminV1Router.use("/features", requireAdmin, adminFeaturesRouter);

// Toggleable admin domain modules (compile-time registry + runtime DB guard)
for (const mod of ENABLED_API_MODULES) {
  if (!mod.admin) continue;
  for (const mount of mod.admin) {
    if (mount.adminOnly) {
      adminV1Router.use(
        mount.path,
        requireAdmin,
        requireModule(mod.id),
        mount.router
      );
    } else {
      adminV1Router.use(mount.path, requireModule(mod.id), mount.router);
    }
  }
}
