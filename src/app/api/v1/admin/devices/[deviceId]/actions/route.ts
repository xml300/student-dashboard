import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

export const POST = createApiHandler<{ deviceId: string }>(
  async (req, { params }) => {
    const { deviceId } = await params;
    const body = await req.json();

    if (!deviceId) {
      throw new BadRequestError("Device ID required");
    }
    if (!body || !body.action) {
      throw new BadRequestError("Action required");
    }

    switch (body.action) {
      case "ping":
        return apiSuccess({ message: "Ping sent successfully!" });
      case "restart":
        return apiSuccess({ message: "Device restarted successfully!" });
      case "edit":
        return apiSuccess({ message: "Device details updated." });
      case "delete":
        return apiSuccess({ message: "Device deleted." });
      default:
        throw new BadRequestError("Unknown action");
    }
  }
);
