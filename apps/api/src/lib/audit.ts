import type { Request } from "express";
import { AuditLogs } from "@attendiq/db";
import { UserRole, type SessionUser } from "@attendiq/shared";

export type AuditEntityType =
  | "course"
  | "session"
  | "attendance"
  | "device"
  | "user"
  | "system";

export interface AuditLogInput {
  action: string;
  entityType: AuditEntityType;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
}

function getRoleLabel(roleId?: number): string {
  switch (roleId) {
    case UserRole.ADMIN:
      return "Admin";
    case UserRole.LECTURER:
      return "Lecturer";
    case UserRole.STUDENT:
      return "Student";
    default:
      return "System";
  }
}

function extractIpAddress(req?: Request): string | null {
  if (!req) return null;
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim().slice(0, 64) || null;
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.length > 0) {
    return realIp.trim().slice(0, 64);
  }
  return req.ip ? req.ip.slice(0, 64) : null;
}

function extractUserAgent(req?: Request): string | null {
  if (!req) return null;
  const ua = req.headers["user-agent"];
  return typeof ua === "string" ? ua : null;
}

export async function recordAuditLog(
  req: Request | undefined,
  actor: Pick<SessionUser, "id" | "roleId"> | null | undefined,
  input: AuditLogInput
) {
  return AuditLogs.create({
    actorId: actor?.id ?? null,
    actorRole: getRoleLabel(actor?.roleId),
    action: input.action,
    entityType: input.entityType,
    entityId:
      input.entityId !== undefined && input.entityId !== null
        ? String(input.entityId)
        : null,
    metadata: input.metadata ?? null,
    ipAddress: extractIpAddress(req),
    userAgent: extractUserAgent(req),
  });
}
