import { z } from "zod";
import {
  canonicalCourseId,
  finiteNumber,
  nonEmptyString,
  optionalFiniteNumber,
  positiveInt,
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

const timeRegex = /^([01]?\d|2[0-3]):[0-5]\d$/;

export const listRecurringSchedulesQuerySchema = {
  query: z.object({
    courseCode: z.string().trim().optional(),
  }),
} satisfies ValidationSchemas;

export const createRecurringScheduleSchema = {
  body: z.object({
    courseCode: canonicalCourseId("Missing courseCode"),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: z.string().trim().regex(timeRegex, "startTime must be HH:mm"),
    duration: z.coerce.number().int().min(5).max(480).default(30),
    lateAfterMinutes: z.number().int().min(1).max(480).nullable().optional(),
    checkInMethod: z.enum(["ble", "qr", "manual"]).default("ble"),
    location: z.string().trim().max(120).nullable().optional(),
    sessionType: z.enum(["lecture", "lab", "tutorial", "exam"]).default("lecture"),
    title: z.string().trim().max(200).nullable().optional(),
    autoOpen: z.boolean().optional().default(false),
    active: z.boolean().optional().default(true),
  }),
} satisfies ValidationSchemas;

export const recurringScheduleIdParamsSchema = {
  params: z.object({
    scheduleId: positiveInt("scheduleId", "Invalid scheduleId"),
  }),
} satisfies ValidationSchemas;

export const updateRecurringScheduleSchema = {
  params: z.object({
    scheduleId: positiveInt("scheduleId", "Invalid scheduleId"),
  }),
  body: z.object({
    dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
    startTime: z.string().trim().regex(timeRegex, "startTime must be HH:mm").optional(),
    duration: z.coerce.number().int().min(5).max(480).optional(),
    lateAfterMinutes: z.number().int().min(1).max(480).nullable().optional(),
    checkInMethod: z.enum(["ble", "qr", "manual"]).optional(),
    location: z.string().trim().max(120).nullable().optional(),
    sessionType: z.enum(["lecture", "lab", "tutorial", "exam"]).optional(),
    title: z.string().trim().max(200).nullable().optional(),
    autoOpen: z.boolean().optional(),
    active: z.boolean().optional(),
  }),
} satisfies ValidationSchemas;
