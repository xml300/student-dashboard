import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { SessionUser } from "@/types/auth";
import { BadRequestError, ForbiddenError, UnauthorizedError } from "./errors";
import { apiRoute, type ApiMiddleware } from "./handler";

export type LecturerUser = SessionUser & { lecturerId: number };
export type StudentUser = SessionUser & { studentId: number };

/**
 * Requires an authenticated session and attaches `ctx.user`.
 */
export const requireAuth: ApiMiddleware<unknown, { user: SessionUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user) {
      throw new UnauthorizedError("Unauthorized");
    }
    return { user };
  };

/**
 * Requires an authenticated user with an assigned `lecturerId`
 * and narrows `ctx.user.lecturerId` to `number`.
 */
export const requireLecturer: ApiMiddleware<unknown, { user: LecturerUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user || !user.lecturerId) {
      throw new UnauthorizedError("No Lecturer Assigned");
    }
    return { user: user as LecturerUser };
  };

/**
 * Requires an authenticated user with an assigned `studentId`
 * and narrows `ctx.user.studentId` to `number`.
 */
export const requireStudent: ApiMiddleware<unknown, { user: StudentUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user || !user.studentId) {
      throw new ForbiddenError("Forbidden");
    }
    return { user: user as StudentUser };
  };

/**
 * Parses the JSON request body and passes it through a custom validator,
 * attaching the validated result as `ctx.body`.
 */
export function validateBody<T>(
  validator: (raw: Record<string, unknown>) => T
): ApiMiddleware<unknown, { body: T }> {
  return async (req: NextRequest) => {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new BadRequestError("Expected a JSON object body");
    }
    const body = validator(parsed as Record<string, unknown>);
    return { body };
  };
}

/**
 * Validates `URLSearchParams` from the request URL and attaches `ctx.query`.
 */
export function validateQuery<T>(
  validator: (searchParams: URLSearchParams) => T
): ApiMiddleware<unknown, { query: T }> {
  return (req: NextRequest) => {
    const searchParams =
      req.nextUrl?.searchParams ?? new URL(req.url).searchParams;
    const query = validator(searchParams);
    return { query };
  };
}

/**
 * Validates `ctx.params` and replaces `ctx.params` with the validated result.
 */
export function validateParams<TParams, TValidated>(
  validator: (params: TParams) => TValidated
): ApiMiddleware<{ params: TParams }, { params: TValidated }> {
  return (_req, ctx) => {
    const params = validator(ctx.params);
    return { params };
  };
}

/**
 * Parses `multipart/form-data` and validates it, attaching `ctx.formData`.
 */
export function validateFormData<T>(
  validator: (formData: FormData) => T
): ApiMiddleware<unknown, { formData: T }> {
  return async (req: NextRequest) => {
    const raw = await req.formData();
    const formData = validator(raw);
    return { formData };
  };
}

/**
 * Pre-configured route builders for common auth levels.
 */
export function authRoute<
  TParams extends Record<string, string> = Record<string, string>,
>() {
  return apiRoute<TParams>().use(requireAuth);
}

export function lecturerRoute<
  TParams extends Record<string, string> = Record<string, string>,
>() {
  return apiRoute<TParams>().use(requireLecturer);
}

export function studentRoute<
  TParams extends Record<string, string> = Record<string, string>,
>() {
  return apiRoute<TParams>().use(requireStudent);
}
