import {
  apiRoute,
  validateParams,
  validateBody,
  requireString,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

const deviceMessages: {
  [deviceId: string]: { message: string; timestamp: number }[];
} = {};

const requireDeviceId = validateParams((params: { deviceId: string }) => {
  if (!params.deviceId) {
    throw new BadRequestError("Device ID required");
  }
  return { deviceId: params.deviceId };
});

export const POST = apiRoute<{ deviceId: string }>()
  .use(requireDeviceId)
  .use(
    validateBody((raw) => ({
      message: requireString(raw, "message", "Device ID and message required"),
    }))
  )
  .handle(async (_req, { params, body }) => {
    const { deviceId } = params;
    if (!deviceMessages[deviceId]) deviceMessages[deviceId] = [];
    deviceMessages[deviceId].push({
      message: body.message,
      timestamp: Date.now(),
    });

    return apiSuccess({ queued: true });
  });

export const GET = apiRoute<{ deviceId: string }>()
  .use(requireDeviceId)
  .handle(async (_req, { params }) => {
    const { deviceId } = params;
    const now = Date.now();
    const allMessages = deviceMessages[deviceId] || [];
    const validMessages = allMessages.filter((m) => now - m.timestamp <= 30000);
    const messages = validMessages.map((m) => m.message);

    deviceMessages[deviceId] = validMessages;
    return apiSuccess({ messages });
  });
