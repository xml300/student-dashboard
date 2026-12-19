import { db } from "@/data/db";
import { authorizedDevices, users } from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUserRequired } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const user = await getCurrentUserRequired();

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
  const user = await getCurrentUserRequired();
  const { uuid, type, status } = await req.json();

  const newDevice = await db
    .insert(authorizedDevices)
    .values({
      userId: user.id,
      uuid,
      type,
      status,
    })
    .returning({ deviceId: authorizedDevices.id });

  await Activities.create({
    category: "Device Management",
    action: "Registered new device",
    affectedItem: uuid,
    details: `Device ${uuid} registered for lecturer ${user.name}`,
  });

  return apiSuccess(newDevice, { status: 201 });
});
