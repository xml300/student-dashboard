import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger, type SessionUser } from "@attendiq/shared";

export function bindUserToLogger(req: Request, user: SessionUser): void {
  req.user = user;
  if (req.log) {
    req.log = req.log.child({
      user: {
        id: user.id,
        roleId: user.roleId,
        ...(user.studentId !== undefined ? { studentId: user.studentId } : {}),
        ...(user.lecturerId !== undefined
          ? { lecturerId: user.lecturerId }
          : {}),
      },
    });
  }
}

function generateRequestId(): string {
  if (typeof crypto.randomUUID === "function") {
    return `req_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `req_${Math.random().toString(36).slice(2, 10)}`;
}

export function requestContext(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && incoming.trim().length > 0
      ? incoming.trim()
      : generateRequestId();

  const startedAt = Date.now();
  req.requestId = requestId;
  req.log = logger.child({
    requestId,
    method: req.method,
    path: req.originalUrl,
  });

  res.setHeader("x-request-id", requestId);

  res.on("finish", () => {
    req.log.debug("API request completed", {
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
    });
  });

  next();
}
