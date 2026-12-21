import { db } from "@/data/db";
import { authorizedDevices, users } from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { createApiHandler, apiSuccess, UnauthorizedError } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  const staffDevices = await db
    .select({
      id: authorizedDevices.id,
      name: users.username,
      type: authorizedDevices.type,
      model: authorizedDevices.uuid,
      status: authorizedDevices.status,
      owner: users.username,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .where(eq(authorizedDevices.userId, user.id));

  return apiSuccess(staffDevices);
});

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }
  const { type, status } = await req.json();

  const [newDevice] = await db
    .insert(authorizedDevices)
    .values({
      userId: user.id,
      uuid: crypto.randomUUID(),
      type,
      status,
    })
    .returning({ deviceId: authorizedDevices.id, uuid: authorizedDevices.uuid});

  await Activities.create({
    userId: user.id,
    category: "Device Management",
    action: "Registered new device",
    affectedItem: newDevice.uuid,
    details: `Device ${newDevice.uuid} registered for lecturer ${user.name}`,
  });

  return apiSuccess(newDevice, { status: 201 });
});
