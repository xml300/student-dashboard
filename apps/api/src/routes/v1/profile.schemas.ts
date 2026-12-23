import { z } from "zod";
import { nonEmptyString } from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const updateAdminProfileSchema = {
  body: z.object({
    name: nonEmptyString("Name is required"),
  }),
} satisfies ValidationSchemas;
