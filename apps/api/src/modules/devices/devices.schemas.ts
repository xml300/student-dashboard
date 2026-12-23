import { z } from "zod";
import { nonEmptyString, positiveInt, trimmedString } from "@/lib/schemas";
import type { ValidationSchemas } from "@/middleware/validate";

export const DEVICE_TYPES = ["Laptop", "Phone"] as const;

export const validateDeviceImageSchema = {
  file: {
    required: true,
    message: "Missing image file",
  },
} satisfies ValidationSchemas;

export const createAdminDeviceSchema = {
  body: z.object({
    name: trimmedString("Device name required"),
    type: z.preprocess(
      (val) => (val === null ? undefined : val),
      z
        .enum(DEVICE_TYPES, {
          error: "Device type must be Laptop or Phone",
        })
        .optional()
    ),
    status: z.string().optional().default("active"),
  }),
} satisfies ValidationSchemas;

export const adminDeviceIdParamsSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device UUID required"),
  }),
} satisfies ValidationSchemas;

export const deviceIdStringParamsSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device ID required"),
  }),
} satisfies ValidationSchemas;

export const deviceActionSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device UUID required"),
  }),
  body: z.discriminatedUnion("action", [
    z.object({
      action: z.literal("rename"),
      name: trimmedString("New device name required"),
    }),
    z.object({
      action: z.literal("edit"),
      data: z
        .object({
          name: trimmedString("Device name required").optional(),
          type: z
            .enum(DEVICE_TYPES, {
              error: "Device type must be Laptop or Phone",
            })
            .optional(),
          status: trimmedString("Status required").optional(),
        })
        .optional(),
    }),
    z.object({
      action: z.enum(["ping", "restart", "start", "stop", "delete"], {
        error: "Unknown action",
      }),
    }),
  ]),
} satisfies ValidationSchemas;

export const registerHardwareDeviceSchema = {
  body: z.object({
    username: trimmedString("Lecturer username required"),
    deviceType: z.enum(DEVICE_TYPES).catch("Laptop"),
    deviceUuid: z.string().uuid("Invalid device UUID").optional(),
    name: z
      .string()
      .trim()
      .max(100)
      .optional(),
  }),
} satisfies ValidationSchemas;

export const deviceMessageSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device ID required"),
  }),
  body: z.object({
    message: nonEmptyString("Device ID and message required"),
  }),
} satisfies ValidationSchemas;

export const deviceResponseSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device ID required"),
  }),
  body: z.object({
    response: z.array(z.unknown(), {
      error: "Device ID and response required",
    }),
  }),
} satisfies ValidationSchemas;

export const beaconAttendanceOverrideSchema = {
  params: z.object({
    deviceId: nonEmptyString("Device ID required"),
    sessionId: positiveInt("sessionId"),
  }),
  body: z.object({
    studentId: positiveInt("studentId"),
    attended: z.boolean({ error: "attended (boolean) is required" }),
  }),
} satisfies ValidationSchemas;
