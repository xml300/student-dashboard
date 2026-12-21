import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { auditLogs, type NewAuditLog } from "../db/schema";

/**
 * Append-only audit log model.
 * Intentionally exposes no update or delete methods to preserve immutability.
 */
export const AuditLogs = {
  create: async (data: NewAuditLog) => {
    const [entry] = await db.insert(auditLogs).values(data).returning();
    return entry;
  },
  get: async (limit = 200) => {
    return db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  },
  getByActorId: async (actorId: number, limit = 100) => {
    return db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.actorId, actorId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  },
  getByEntity: async (entityType: string, entityId: string, limit = 100) => {
    return db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.entityType, entityType),
          eq(auditLogs.entityId, entityId)
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  },
};
