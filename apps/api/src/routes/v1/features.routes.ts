import { Router } from "express";
import {
  getEnabledModules,
  listFeatureFlags,
  setModuleEnabled,
} from "@/lib/featureFlags";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";
import { getValidated, validate } from "@/middleware/validate";
import { toggleFeatureSchema } from "./features.schemas";

export const adminFeaturesRouter = Router();

adminFeaturesRouter.get("/", async (_req, res) => {
  const [features, enabledModules] = await Promise.all([
    listFeatureFlags(),
    getEnabledModules(),
  ]);
  return sendSuccess(res, { features, enabledModules });
});

adminFeaturesRouter.patch(
  "/:moduleKey",
  validate(toggleFeatureSchema),
  async (req, res) => {
    const {
      params: { moduleKey },
      body: { enabled },
    } = getValidated(req, toggleFeatureSchema);

    const feature = await setModuleEnabled(moduleKey, enabled, req.user!.id);

    await recordAuditLog(req, req.user, {
      action: enabled ? "feature.enabled" : "feature.disabled",
      entityType: "system",
      entityId: moduleKey,
      metadata: {
        moduleKey,
        enabled,
      },
    });

  const [features, enabledModules] = await Promise.all([
    listFeatureFlags(),
    getEnabledModules(),
  ]);

  return sendSuccess(res, { feature, features, enabledModules });
});
