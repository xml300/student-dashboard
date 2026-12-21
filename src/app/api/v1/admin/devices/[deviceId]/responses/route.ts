import {
  apiRoute,
  validateParams,
  validateBody,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

const deviceResponses: {
  [deviceId: string]: { response: string[]; timestamp: number }[];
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
    validateBody((raw) => {
      if (!Array.isArray(raw.response)) {
        throw new BadRequestError("Device ID and response required");
      }
      return { response: raw.response as string[][] };
    })
  )
  .handle(async (_req, { params, body }) => {
    const { deviceId } = params;

    if (!deviceResponses[deviceId]) deviceResponses[deviceId] = [];
    for (const res of body.response) {
      deviceResponses[deviceId].push({
        response: res,
        timestamp: Date.now(),
      });
    }

    return apiSuccess({ recorded: true });
  });

export const GET = apiRoute<{ deviceId: string }>()
  .use(requireDeviceId)
  .handle(async (_req, { params }) => {
    const { deviceId } = params;
    const now = Date.now();
    const allResponses = deviceResponses[deviceId] || [];
    const validResponses = allResponses.filter(
      (r) => now - r.timestamp <= 30000
    );
    const responses = validResponses.map((r) => r.response);
    deviceResponses[deviceId] = validResponses;

    return apiSuccess({ responses });
  });
