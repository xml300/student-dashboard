import { z } from "zod";
import {
  canonicalCourseId,
  finiteNumber,
  nonEmptyString,
  normalizedCourseId,
  optionalFiniteNumber,
  optionalPositiveInt,
  positiveInt,
  trimmedString,
} from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const createCourseSchema = {
  body: z.object({
    name: nonEmptyString("Missing required fields"),
    code: normalizedCourseId(),
    desc: nonEmptyString("Missing required fields"),
    unit: finiteNumber("Invalid or missing unit"),
    semester: finiteNumber("Invalid or missing semester"),
    status: z.string().optional().default("active"),
  }),
} satisfies ValidationSchemas;

export const assignCourseSchema = {
  body: z.object({
    courseId: canonicalCourseId(),
  }),
} satisfies ValidationSchemas;

export const recordCourseAttendanceSchema = {
  params: z.object({
    courseId: canonicalCourseId(),
  }),
  body: z.object({
    studentId: finiteNumber("Missing or invalid studentId"),
    sessionId: finiteNumber("Missing or invalid sessionId"),
    attendanceRecord: finiteNumber("Missing or invalid attendanceRecord"),
    remarks: z.string().trim().max(500).nullable().optional(),
  }),
} satisfies ValidationSchemas;

export const updateCourseAttendanceSchema = {
  params: z.object({
    courseId: canonicalCourseId(),
  }),
  body: z.object({
    recordId: positiveInt("recordId"),
    attendanceRecord: finiteNumber("Missing or invalid attendanceRecord"),
    remarks: z.string().trim().max(500).nullable().optional(),
  }),
} satisfies ValidationSchemas;

export const updateCourseSchema = {
  params: z.object({
    courseId: canonicalCourseId(),
  }),
  body: z.object({
    name: trimmedString("Course name cannot be empty").optional(),
    desc: z.string().trim().optional(),
    status: z
      .enum(["active", "archived"], {
        error: "Status must be 'active' or 'archived'",
      })
      .optional(),
    unit: optionalPositiveInt("unit", "Course unit must be a positive integer"),
    semester: optionalFiniteNumber("Semester must be 1 or 2").refine(
      (val) => val === undefined || val === 1 || val === 2,
      { error: "Semester must be 1 or 2" }
    ),
  }),
} satisfies ValidationSchemas;

export const courseStudentParamsSchema = {
  params: z.object({
    courseId: canonicalCourseId(),
    studentId: positiveInt("studentId"),
  }),
} satisfies ValidationSchemas;
