import { eq } from "drizzle-orm";
import { db } from "../db";
import { featureFlags, users } from "../db/schema";

export interface FeatureFlagRowWithActor {
  id: number;
  moduleKey: string;
  enabled: boolean;
  updatedBy: number | null;
  updatedByUsername: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const FeatureFlags = {
  getAll: async (): Promise<FeatureFlagRowWithActor[]> => {
    return db
      .select({
        id: featureFlags.id,
        moduleKey: featureFlags.moduleKey,
        enabled: featureFlags.enabled,
        updatedBy: featureFlags.updatedBy,
        updatedByUsername: users.username,
        createdAt: featureFlags.createdAt,
        updatedAt: featureFlags.updatedAt,
      })
      .from(featureFlags)
      .leftJoin(users, eq(featureFlags.updatedBy, users.id));
  },

  getByKey: async (moduleKey: string) => {
    const [row] = await db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.moduleKey, moduleKey))
      .limit(1);
    return row ?? null;
  },

  setEnabled: async (
    moduleKey: string,
    enabled: boolean,
    updatedBy: number | null
  ) => {
    const now = new Date();
    const [row] = await db
      .insert(featureFlags)
      .values({
        moduleKey,
        enabled,
        updatedBy,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: featureFlags.moduleKey,
        set: {
          enabled,
          updatedBy,
          updatedAt: now,
        },
      })
      .returning();
    return row;
  },
};
