import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

const deviceResponses: {
  [deviceId: string]: { response: string[]; timestamp: number }[];
} = {};

export const POST = createApiHandler<{ deviceId: string }>(
  async (req, { params }) => {
    const { deviceId } = await params;
    const { response } = await req.json();

    if (!deviceId || !response) {
      throw new BadRequestError("Device ID and response required");
    }

    if (!deviceResponses[deviceId]) deviceResponses[deviceId] = [];
    for (const res of response) {
      deviceResponses[deviceId].push({
        response: res,
        timestamp: Date.now(),
      });
    }

    return apiSuccess({ recorded: true });
  }
);

export const GET = createApiHandler<{ deviceId: string }>(
  async (_req, { params }) => {
    const { deviceId } = await params;
    if (!deviceId) {
      throw new BadRequestError("Device ID required");
    }

    const now = Date.now();
    const allResponses = deviceResponses[deviceId] || [];
    const validResponses = allResponses.filter(
      (r) => now - r.timestamp <= 30000
    );
    const responses = validResponses.map((r) => r.response);
    deviceResponses[deviceId] = validResponses;

    return apiSuccess({ responses });
  }
);
