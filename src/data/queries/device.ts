import { eq } from "drizzle-orm";
import { db } from "../db";
import { authorizedDevices, users, roles } from "../db/schema";

export async function getAuthorizedDevicesWithOwner(userId?: number) {
  const baseQuery = db
    .select({
      id: authorizedDevices.id,
      userId: authorizedDevices.userId,
      uuid: authorizedDevices.uuid,
      type: authorizedDevices.type,
      status: authorizedDevices.status,
      authorizedAt: authorizedDevices.authorizedAt,
      updatedAt: authorizedDevices.updatedAt,
      ownerName: users.username,
      ownerRoleId: users.roleId,
      ownerRoleName: roles.name,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .leftJoin(roles, eq(users.roleId, roles.id));

  if (userId !== undefined) {
    return await baseQuery.where(eq(authorizedDevices.userId, userId));
  }
  return await baseQuery;
}

export async function getAuthorizedDeviceWithOwnerById(deviceId: number) {
  const [row] = await db
    .select({
      id: authorizedDevices.id,
      userId: authorizedDevices.userId,
      uuid: authorizedDevices.uuid,
      type: authorizedDevices.type,
      status: authorizedDevices.status,
      authorizedAt: authorizedDevices.authorizedAt,
      updatedAt: authorizedDevices.updatedAt,
      ownerName: users.username,
      ownerRoleId: users.roleId,
      ownerRoleName: roles.name,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .leftJoin(roles, eq(users.roleId, roles.id))
    .where(eq(authorizedDevices.id, deviceId))
    .limit(1);

  return row ?? null;
}
