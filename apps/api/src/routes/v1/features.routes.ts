import { Router } from "express";
import {
  APP_MODULES,
  BadRequestError,
  isAppModuleKey,
} from "@attendiq/shared";
import {
  getEnabledModules,
  listFeatureFlags,
  setModuleEnabled,
} from "@/lib/featureFlags";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";

export const adminFeaturesRouter = Router();

adminFeaturesRouter.get("/", async (_req, res) => {
  const [features, enabledModules] = await Promise.all([
    listFeatureFlags(),
    getEnabledModules(),
  ]);
  return sendSuccess(res, { features, enabledModules });
});

adminFeaturesRouter.patch("/:moduleKey", async (req, res) => {
  const rawKey = req.params.moduleKey;
  if (typeof rawKey !== "string" || !isAppModuleKey(rawKey)) {
    throw new BadRequestError(
      `Unknown module '${String(rawKey)}'. Valid modules: ${APP_MODULES.join(", ")}`
    );
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.enabled !== "boolean") {
    throw new BadRequestError("'enabled' must be a boolean");
  }

  const feature = await setModuleEnabled(rawKey, body.enabled, req.user!.id);

  await recordAuditLog(req, req.user, {
    action: body.enabled ? "feature.enabled" : "feature.disabled",
    entityType: "system",
    entityId: rawKey,
    metadata: {
      moduleKey: rawKey,
      enabled: body.enabled,
    },
  });

  const [features, enabledModules] = await Promise.all([
    listFeatureFlags(),
    getEnabledModules(),
  ]);

  return sendSuccess(res, { feature, features, enabledModules });
});
