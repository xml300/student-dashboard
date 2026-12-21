import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { UserRole, type SessionUser } from "@/types/auth";
import { BadRequestError, ForbiddenError, UnauthorizedError } from "./errors";
import { apiRoute, type ApiMiddleware } from "./handler";

export type LecturerUser = SessionUser & { lecturerId: number };
export type StudentUser = SessionUser & { studentId: number };

export const requireAuth: ApiMiddleware<unknown, { user: SessionUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user) {
      throw new UnauthorizedError("Unauthorized");
    }
    return { user };
  };

export const requireLecturer: ApiMiddleware<unknown, { user: LecturerUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user || !user.lecturerId) {
      throw new UnauthorizedError("No Lecturer Assigned");
    }
    return { user: user as LecturerUser };
  };

export const requireStudent: ApiMiddleware<unknown, { user: StudentUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user || !user.studentId) {
      throw new ForbiddenError("Forbidden");
    }
    return { user: user as StudentUser };
  };

export const requireAdmin: ApiMiddleware<unknown, { user: SessionUser }> =
  async () => {
    const user = await getCurrentUser();
    if (!user) {
      throw new UnauthorizedError("Unauthorized");
    }
    if (user.roleId !== UserRole.ADMIN) {
      throw new ForbiddenError("Admin access required");
    }
    return { user };
  };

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

export function validateParams<TParams, TValidated>(
  validator: (params: TParams) => TValidated
): ApiMiddleware<{ params: TParams }, { params: TValidated }> {
  return (_req, ctx) => {
    const params = validator(ctx.params);
    return { params };
  };
}

export function validateFormData<T>(
  validator: (formData: FormData) => T
): ApiMiddleware<unknown, { formData: T }> {
  return async (req: NextRequest) => {
    const raw = await req.formData();
    const formData = validator(raw);
    return { formData };
  };
}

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

export function adminRoute<
  TParams extends Record<string, string> = Record<string, string>,
>() {
  return apiRoute<TParams>().use(requireAdmin);
}
