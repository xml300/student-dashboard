import { Activities } from "@/data/models/activities";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { getStaffDevicesApi } from "@/data/queries/device";
import { recordAuditLog } from "@/lib/audit";
import {
  authRoute,
  validateBody,
  optionalString,
  oneOf,
  apiSuccess,
} from "@/lib/api/handler";

const DEVICE_TYPES = ["Laptop", "Phone"] as const;

export const GET = authRoute().handle(async (_req, { user }) => {
  const staffDevices = await getStaffDevicesApi(user.id);
  return apiSuccess(staffDevices);
});

export const POST = authRoute()
  .use(
    validateBody((raw) => ({
      type:
        raw.type === undefined || raw.type === null
          ? undefined
          : oneOf(raw.type, DEVICE_TYPES, "Device type must be Laptop or Phone"),
      status: optionalString(raw, "status") ?? "active",
    }))
  )
  .handle(async (req, { user, body }) => {
    const created = await AuthorizedDevices.create({
      userId: user.id,
      uuid: crypto.randomUUID(),
      type: body.type,
      status: body.status,
    });
    const newDevice = { deviceId: created.id, uuid: created.uuid };

    await Promise.all([
      Activities.create({
        userId: user.id,
        category: "Device Management",
        action: "Registered new device",
        affectedItem: newDevice.uuid,
        details: `Device ${newDevice.uuid} registered for lecturer ${user.name}`,
      }),
      recordAuditLog(req, user, {
        action: "device.registered",
        entityType: "device",
        entityId: newDevice.uuid,
        metadata: {
          deviceId: newDevice.deviceId,
          type: body.type ?? null,
          status: body.status,
        },
      }),
    ]);

    return apiSuccess(newDevice, { status: 201 });
  });
