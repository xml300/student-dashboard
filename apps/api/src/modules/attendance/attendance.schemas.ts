import { z } from "zod";
import {
  canonicalCourseId,
  nonEmptyString,
  optionalFiniteNumber,
  positiveInt,
} from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const attendanceTrendQuerySchema = {
  query: z.object({
    range: z.enum(["weekly", "monthly", "semester"]).catch("weekly"),
  }),
} satisfies ValidationSchemas;

export const markAttendanceSchema = {
  body: z.object({
    uuid: nonEmptyString("Missing uuid or sessionId"),
    sessionId: positiveInt("sessionId", "Missing uuid or sessionId"),
    beaconToken: z.string().trim().optional().default(""),
    beaconUuid: z.string().trim().optional().default(""),
  }),
} satisfies ValidationSchemas;

export const attendanceRoomsSchema = {
  body: z.object({
    sessionId: positiveInt("sessionId", "Missing sessionId"),
  }),
} satisfies ValidationSchemas;

export const attendanceSummarySchema = {
  query: z.object({
    sessionId: positiveInt("sessionId", "Missing sessionId"),
  }),
} satisfies ValidationSchemas;

export const createLectureSessionSchema = {
  body: z.object({
    courseId: canonicalCourseId("Missing courseId"),
    duration: optionalFiniteNumber("Invalid duration"),
  }),
} satisfies ValidationSchemas;
