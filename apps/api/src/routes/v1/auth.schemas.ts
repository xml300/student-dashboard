import { z } from "zod";
import { nonEmptyString } from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const loginSchema = {
  body: z.object({
    username: nonEmptyString("Username is required"),
    password: nonEmptyString("Password is required"),
  }),
} satisfies ValidationSchemas;

export const signupSchema = {
  body: z.object({
    username: nonEmptyString("Username is required"),
    password: nonEmptyString("Password is required"),
    accountType: z.enum(["student", "staff"], {
      error: "accountType must be 'student' or 'staff'",
    }),
  }),
} satisfies ValidationSchemas;
