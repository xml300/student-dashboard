import type { Response } from "express";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  AppError,
} from "@attendiq/shared";

export function sendSuccess<T>(
  res: Response,
  data: T,
  options?: {
    status?: number;
    meta?: Record<string, unknown>;
  }
): Response<ApiSuccessResponse<T>> {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(options?.meta ? { meta: options.meta } : {}),
  };

  return res.status(options?.status ?? 200).json(body);
}

export function sendError(
  res: Response,
  error: AppError,
  requestId?: string
): Response<ApiErrorResponse> {
  if (requestId) {
    res.setHeader("x-request-id", requestId);
  }

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  };

  return res.status(error.statusCode).json(body);
}
