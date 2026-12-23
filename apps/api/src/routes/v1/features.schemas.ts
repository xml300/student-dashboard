import { z } from "zod";
import { APP_MODULES, isAppModuleKey, type AppModuleKey } from "@attendiq/shared";
import type { ValidationSchemas } from "@/middleware/validate";

export const toggleFeatureSchema = {
  params: z.object({
    moduleKey: z
      .string({
        error: `Unknown module. Valid modules: ${APP_MODULES.join(", ")}`,
      })
      .refine((val): val is AppModuleKey => isAppModuleKey(val), {
        error: `Unknown module. Valid modules: ${APP_MODULES.join(", ")}`,
      }),
  }),
  body: z.object({
    enabled: z.boolean({ error: "'enabled' must be a boolean" }),
  }),
} satisfies ValidationSchemas;
