import { z } from "zod";
import {
  canonicalCourseId,
  optionalFiniteNumber,
  positiveInt,
} from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const checkInMethodSchema = z.enum(["ble", "qr", "manual"]);
export const sessionTypeSchema = z.enum(["lecture", "lab", "tutorial", "exam"]);
export const excusedPolicySchema = z.enum(["exclude", "present", "absent"]);

export const attendanceTrendQuerySchema = {
  query: z.object({
    range: z.enum(["weekly", "monthly", "semester"]).catch("weekly"),
  }),
} satisfies ValidationSchemas;

export const markAttendanceSchema = {
  body: z.object({
    uuid: z.string().trim().optional().default(""),
    sessionId: positiveInt("sessionId", "Missing sessionId"),
    beaconToken: z.string().trim().optional().default(""),
    beaconUuid: z.string().trim().optional().default(""),
    qrToken: z.string().trim().optional().default(""),
    pin: z.string().trim().optional().default(""),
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
    checkInMethod: checkInMethodSchema.optional(),
    lateAfterMinutes: z.number().int().min(1).max(600).nullable().optional(),
    qrRotationSeconds: z.number().int().min(10).max(300).optional(),
    title: z.string().trim().max(200).nullable().optional(),
    location: z.string().trim().max(120).nullable().optional(),
    sessionType: sessionTypeSchema.optional(),
  }),
} satisfies ValidationSchemas;

export const extendLectureSessionSchema = {
  params: z.object({
    sessionId: positiveInt("sessionId", "Invalid sessionId"),
  }),
  body: z.object({
    additionalMinutes: z.coerce.number().int().min(1).max(240),
    reopen: z.boolean().optional().default(false),
  }),
} satisfies ValidationSchemas;

export const reopenLectureSessionSchema = {
  params: z.object({
    sessionId: positiveInt("sessionId", "Invalid sessionId"),
  }),
  body: z.object({
    duration: z.coerce.number().int().min(1).max(240).optional().default(15),
  }),
} satisfies ValidationSchemas;

export const updateCourseAttendanceSettingsSchema = {
  params: z.object({
    courseId: canonicalCourseId("Missing courseId"),
  }),
  body: z.object({
    lateWeight: z.number().min(0).max(1).optional(),
    excusedPolicy: excusedPolicySchema.optional(),
    defaultCheckInMethod: checkInMethodSchema.optional(),
    defaultDuration: z.number().int().min(5).max(480).optional(),
    defaultLateAfterMinutes: z.number().int().min(1).max(480).nullable().optional(),
  }),
} satisfies ValidationSchemas;

export const excuseIdParamsSchema = {
  params: z.object({
    excuseId: positiveInt("excuseId", "Invalid excuseId"),
  }),
} satisfies ValidationSchemas;

export const listAdminExcusesQuerySchema = {
  query: z.object({
    courseCode: z.string().trim().optional(),
    status: z.enum(["pending", "approved", "rejected"]).optional(),
  }),
} satisfies ValidationSchemas;

export const reviewExcuseSchema = {
  params: z.object({
    excuseId: positiveInt("excuseId", "Invalid excuseId"),
  }),
  body: z.object({
    status: z.enum(["approved", "rejected"]),
    reviewNote: z.string().trim().max(500).nullable().optional(),
  }),
} satisfies ValidationSchemas;
