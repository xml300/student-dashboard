import { Router } from "express";
import { ENABLED_API_MODULES } from "@/modules/registry.generated";
import { requireModule } from "@/middleware/requireModule";
import { authRouter } from "./auth.routes";
import { dashboardRouter } from "./dashboard.routes";
import { studentsRouter } from "./students.routes";
import { profileRouter } from "./profile.routes";
import { adminV1Router } from "./admin.routes";
import { meV1Router } from "./me.routes";

export const v1Router = Router();

// Core routes (always enabled)
v1Router.use("/auth", authRouter);
v1Router.use("/dashboard", dashboardRouter);
v1Router.use("/students", studentsRouter);
v1Router.use("/profile", profileRouter);

// Grouped portal base paths
v1Router.use("/me", meV1Router);
v1Router.use("/admin", adminV1Router);

// Toggleable domain base paths (compile-time registry + runtime DB guard)
for (const mod of ENABLED_API_MODULES) {
  if (!mod.v1) continue;
  for (const mount of mod.v1) {
    v1Router.use(mount.path, requireModule(mod.id), mount.router);
  }
}
