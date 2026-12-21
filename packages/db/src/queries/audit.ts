import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { auditLogs, users } from "../db/schema";

export async function getAllAuditLogsWithActors(limit = 250) {
  return db
    .select({
      id: auditLogs.id,
      actorId: auditLogs.actorId,
      actorUsername: users.username,
      actorRole: auditLogs.actorRole,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      ipAddress: auditLogs.ipAddress,
      userAgent: auditLogs.userAgent,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
