import { Router } from "express";
import { ENABLED_API_MODULES } from "@/modules/registry.generated";
import { requireStudent } from "@/middleware/auth";
import { requireModule } from "@/middleware/requireModule";

export const meV1Router = Router();

// All /api/v1/me/* routes inherit student auth once here
meV1Router.use(requireStudent);

for (const mod of ENABLED_API_MODULES) {
  if (!mod.me) continue;
  for (const mount of mod.me) {
    meV1Router.use(mount.path, requireModule(mod.id), mount.router);
  }
}
