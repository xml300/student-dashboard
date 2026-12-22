import { BadRequestError } from "./errors";

export function requireString(
  obj: Record<string, unknown>,
  key: string,
  message?: string
): string {
  const val = obj[key];
  if (typeof val !== "string" || val.trim().length === 0) {
    throw new BadRequestError(message ?? `Missing or invalid ${key}`);
  }
  return val;
}

export function optionalString(
  obj: Record<string, unknown>,
  key: string
): string | undefined {
  const val = obj[key];
  return typeof val === "string" ? val : undefined;
}

export function requireNumber(
  obj: Record<string, unknown>,
  key: string,
  message?: string
): number {
  const raw = obj[key];
  const num = typeof raw === "number" ? raw : Number(raw);
  if (raw === undefined || raw === null || raw === "" || Number.isNaN(num)) {
    throw new BadRequestError(message ?? `Missing or invalid ${key}`);
  }
  return num;
}

export function optionalNumber(
  obj: Record<string, unknown>,
  key: string
): number | undefined {
  const raw = obj[key];
  if (raw === undefined || raw === null || raw === "") return undefined;
  const num = typeof raw === "number" ? raw : Number(raw);
  return Number.isNaN(num) ? undefined : num;
}

export function requirePositiveInt(
  raw: unknown,
  label = "id",
  message?: string
): number {
  if (raw === undefined || raw === null || raw === "") {
    throw new BadRequestError(message ?? `Missing ${label}`);
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new BadRequestError(message ?? `Invalid ${label}`);
  }
  return num;
}

export function oneOf<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  message?: string
): T {
  if (typeof raw !== "string" || !allowed.includes(raw as T)) {
    throw new BadRequestError(
      message ?? `Must be one of: ${allowed.join(", ")}`
    );
  }
  return raw as T;
}

export const COURSE_ID_MAX_LENGTH = 20;
const COURSE_ID_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeCourseId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isCanonicalCourseId(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= COURSE_ID_MAX_LENGTH &&
    COURSE_ID_SLUG_REGEX.test(value)
  );
}

export function requireNormalizedCourseId(
  raw: unknown,
  message?: string
): string {
  if (typeof raw !== "string") {
    throw new BadRequestError(message ?? "Invalid course code");
  }
  const slug = normalizeCourseId(raw);
  if (!slug) {
    throw new BadRequestError(
      message ?? "Course code must contain at least one letter or number"
    );
  }
  if (slug.length > COURSE_ID_MAX_LENGTH) {
    throw new BadRequestError(
      message ??
        `Normalized course code must be at most ${COURSE_ID_MAX_LENGTH} characters`
    );
  }
  return slug;
}

export function requireCanonicalCourseId(
  raw: unknown,
  message?: string
): string {
  if (typeof raw !== "string" || !isCanonicalCourseId(raw)) {
    throw new BadRequestError(
      message ??
        `Invalid courseId: must be a canonical lowercase slug (1-${COURSE_ID_MAX_LENGTH} chars, e.g. csc-101)`
    );
  }
  return raw;
}
