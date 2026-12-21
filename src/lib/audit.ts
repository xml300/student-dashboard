import type { NextRequest } from "next/server";
import { AuditLogs } from "@/data/models/audit-logs";
import { UserRole, type SessionUser } from "@/types/auth";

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

function extractIpAddress(req?: NextRequest | Request): string | null {
  if (!req) return null;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim().slice(0, 64) || null;
  }
  const realIp = req.headers.get("x-real-ip");
  return realIp ? realIp.trim().slice(0, 64) : null;
}

function extractUserAgent(req?: NextRequest | Request): string | null {
  if (!req) return null;
  return req.headers.get("user-agent") || null;
}

export async function recordAuditLog(
  req: NextRequest | Request | undefined,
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
