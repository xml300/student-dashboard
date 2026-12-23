import { z } from "zod";
import {
  canonicalCourseId,
  finiteNumber,
  nonEmptyString,
  optionalFiniteNumber,
} from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const createScheduleSchema = {
  body: z.object({
    courseId: canonicalCourseId("Missing required fields"),
    sessionDatetime: nonEmptyString("Missing required fields"),
    duration: finiteNumber("Missing required fields"),
    status: z.string().optional().default("scheduled"),
  }),
} satisfies ValidationSchemas;

export const updateScheduleSchema = {
  body: z.object({
    sessionId: finiteNumber("Missing sessionId"),
    sessionDatetime: z.string().optional(),
    duration: optionalFiniteNumber("Invalid duration"),
  }),
} satisfies ValidationSchemas;

export const deleteScheduleSchema = {
  body: z.object({
    sessionId: finiteNumber("Missing sessionId"),
  }),
} satisfies ValidationSchemas;
