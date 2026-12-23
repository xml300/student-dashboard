import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { AuthorizedDevice, authorizedDevices } from "../db/schema";


export const AuthorizedDevices = {
    get: async () => {
        const devices = await db.select().from(authorizedDevices);
        return devices;
    },
    getById: async (uuid: string) => {
        const [device] = await db.select().from(authorizedDevices).where(eq(authorizedDevices.uuid, uuid)).limit(1);
        return device;
    },
    getByUuid: async (uuid: string) => {
        const [device] = await db.select().from(authorizedDevices).where(eq(authorizedDevices.uuid, uuid)).limit(1);
        return device;
    },
    getByUserId: async (userId: number) => {
        const devices = await db.select().from(authorizedDevices).where(eq(authorizedDevices.userId, userId));
        return devices;
    },
    getLatestByUserId: async (userId: number) => {
        const [device] = await db
            .select()
            .from(authorizedDevices)
            .where(eq(authorizedDevices.userId, userId))
            .orderBy(desc(authorizedDevices.updatedAt))
            .limit(1);
        return device ?? null;
    },
    create: async (data: typeof authorizedDevices.$inferInsert) => {
        const [newDevice] = await db.insert(authorizedDevices).values(data).returning();
        return newDevice;
    },
    update: async (uuid: string, data: Partial<AuthorizedDevice>) => {
        const [updatedDevice] = await db.update(authorizedDevices).set(data).where(eq(authorizedDevices.uuid, uuid)).returning();
        return updatedDevice;
    },
    delete: async (uuid: string) => {
        const [deletedDevice] = await db.delete(authorizedDevices).where(eq(authorizedDevices.uuid, uuid)).returning();
        return deletedDevice;
    },
    deleteByUserId: async (userId: number) => {
        return await db
            .delete(authorizedDevices)
            .where(eq(authorizedDevices.userId, userId))
            .returning();
    }
}