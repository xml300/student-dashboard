import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

const deviceMessages: {
  [deviceId: string]: { message: string; timestamp: number }[];
} = {};

export const POST = createApiHandler<{ deviceId: string }>(
  async (req, { params }) => {
    const { deviceId } = await params;
    const body = await req.json();

    if (!deviceId || !body?.message) {
      throw new BadRequestError("Device ID and message required");
    }

    if (!deviceMessages[deviceId]) deviceMessages[deviceId] = [];
    deviceMessages[deviceId].push({
      message: body.message,
      timestamp: Date.now(),
    });

    return apiSuccess({ queued: true });
  }
);

export const GET = createApiHandler<{ deviceId: string }>(
  async (_req, { params }) => {
    const { deviceId } = await params;
    if (!deviceId) {
      throw new BadRequestError("Device ID required");
    }

    const now = Date.now();
    const allMessages = deviceMessages[deviceId] || [];
    const validMessages = allMessages.filter((m) => now - m.timestamp <= 30000);
    const messages = validMessages.map((m) => m.message);

    deviceMessages[deviceId] = validMessages;
    return apiSuccess({ messages });
  }
);
