import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { getDeviceDetailExtras } from "@/data/queries/device";
import {
  apiRoute,
  validateParams,
  requirePositiveInt,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

interface NewActivity {
  event: string;
  timestamp: Date | null;
  status: string;
  details?: string;
  category?: string;
}

export const GET = apiRoute<{ deviceId: string }>()
  .use(
    validateParams((params) => ({
      deviceId: requirePositiveInt(params.deviceId, "deviceId", "Device ID required"),
    }))
  )
  .handle(async (_req, { params }) => {
    const device = await AuthorizedDevices.getById(params.deviceId);
    if (!device) {
      throw new NotFoundError("Device not found");
    }

    const { assignedCourses, deviceActivities, fallbackSessions } =
      await getDeviceDetailExtras(device.uuid, device.userId);

    let recentActivity: NewActivity[] = [];
    if (deviceActivities.length) {
      recentActivity = deviceActivities.map((a) => ({
        event: a.action,
        timestamp: a.timestamp,
        status: "success",
        details: a.details,
        category: a.category,
      }));
    } else if (fallbackSessions.length) {
      recentActivity = fallbackSessions.map((s) => ({
        event: `Session ${s.sessionId} for course ${s.courseCode}`,
        timestamp: s.event,
        status: "success",
      }));
    }

    return apiSuccess({
      id: device.id,
      name: device.uuid,
      type: device.type || "Tablet",
      model: device.uuid,
      status: device.status || "active",
      lastSync: recentActivity.length ? recentActivity[0].timestamp : "",
      lastUsed: recentActivity.length ? recentActivity[0].timestamp : "",
      assignedCourses,
      recentActivity,
    });
  });
