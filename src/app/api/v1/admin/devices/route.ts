import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { getStaffDevicesApi } from "@/data/queries/device";
import {
  createApiHandler,
  apiSuccess,
  UnauthorizedError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  const staffDevices = await getStaffDevicesApi(user.id);
  return apiSuccess(staffDevices);
});

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }
  const { type, status } = await req.json();

  const created = await AuthorizedDevices.create({
    userId: user.id,
    uuid: crypto.randomUUID(),
    type,
    status,
  });
  const newDevice = { deviceId: created.id, uuid: created.uuid };

  await Activities.create({
    userId: user.id,
    category: "Device Management",
    action: "Registered new device",
    affectedItem: newDevice.uuid,
    details: `Device ${newDevice.uuid} registered for lecturer ${user.name}`,
  });

  return apiSuccess(newDevice, { status: 201 });
});
