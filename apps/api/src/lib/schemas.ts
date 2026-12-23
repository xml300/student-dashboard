import { z } from "zod";
import {
  COURSE_ID_MAX_LENGTH,
  isCanonicalCourseId,
  normalizeCourseId,
} from "@attendiq/shared";

const emptyToUndefined = (val: unknown) =>
  val === undefined || val === null || val === "" ? undefined : val;

const coerceNumericInput = (val: unknown) => {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return val;
};

export function nonEmptyString(message = "Required") {
  return z
    .string({ error: message })
    .refine((val) => val.trim().length > 0, { error: message });
}

export function trimmedString(message = "Required") {
  return z.string({ error: message }).trim().min(1, { error: message });
}

export function optionalString() {
  return z.string().optional();
}

export function finiteNumber(message = "Must be a valid number") {
  return z.preprocess(
    coerceNumericInput,
    z.number({ error: message }).finite({ error: message })
  );
}

export function optionalFiniteNumber(message = "Must be a valid number") {
  return z.preprocess(emptyToUndefined, finiteNumber(message).optional());
}

export function positiveInt(label = "id", message?: string) {
  const msg = message ?? `Invalid ${label}`;
  return z.preprocess(
    coerceNumericInput,
    z
      .number({ error: msg })
      .int({ error: msg })
      .positive({ error: msg })
  );
}

export function optionalPositiveInt(label = "id", message?: string) {
  return z.preprocess(emptyToUndefined, positiveInt(label, message).optional());
}

export function canonicalCourseId(
  message = `Invalid courseId: must be a canonical lowercase slug (1-${COURSE_ID_MAX_LENGTH} chars, e.g. csc-101)`
) {
  return z
    .string({ error: message })
    .refine((val) => isCanonicalCourseId(val), { error: message });
}

export function normalizedCourseId(message?: string) {
  return z
    .string({ error: message ?? "Invalid course code" })
    .transform((val) => normalizeCourseId(val))
    .refine((slug) => slug.length > 0, {
      error:
        message ?? "Course code must contain at least one letter or number",
    })
    .refine((slug) => slug.length <= COURSE_ID_MAX_LENGTH, {
      error:
        message ??
        `Normalized course code must be at most ${COURSE_ID_MAX_LENGTH} characters`,
    });
}

export const courseIdParamsSchema = {
  params: z.object({
    courseId: canonicalCourseId(),
  }),
};

export const sessionIdParamsSchema = {
  params: z.object({
    sessionId: positiveInt("sessionId"),
  }),
};
