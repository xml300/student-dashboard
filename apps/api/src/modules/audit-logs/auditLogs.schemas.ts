import { z } from "zod";
import type { ValidationSchemas } from "@/middleware/validate";

export const auditLogsQuerySchema = {
  query: z.object({
    limit: z
      .preprocess((val) => {
        if (val === undefined || val === null || val === "") return 250;
        const parsed = Number.parseInt(String(val), 10);
        return Number.isFinite(parsed) && parsed > 0
          ? Math.min(parsed, 500)
          : 250;
      }, z.number().int().min(1).max(500))
      .default(250),
  }),
} satisfies ValidationSchemas;
