import {
  apiRoute,
  validateParams,
  validateBody,
  oneOf,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

const DEVICE_ACTIONS = ["ping", "restart", "edit", "delete"] as const;

export const POST = apiRoute<{ deviceId: string }>()
  .use(
    validateParams((params) => {
      if (!params.deviceId) {
        throw new BadRequestError("Device ID required");
      }
      return { deviceId: params.deviceId };
    })
  )
  .use(
    validateBody((raw) => {
      if (!raw.action) {
        throw new BadRequestError("Action required");
      }
      return {
        action: oneOf(raw.action, DEVICE_ACTIONS, "Unknown action"),
      };
    })
  )
  .handle(async (_req, { body }) => {
    switch (body.action) {
      case "ping":
        return apiSuccess({ message: "Ping sent successfully!" });
      case "restart":
        return apiSuccess({ message: "Device restarted successfully!" });
      case "edit":
        return apiSuccess({ message: "Device details updated." });
      case "delete":
        return apiSuccess({ message: "Device deleted." });
    }
  });
