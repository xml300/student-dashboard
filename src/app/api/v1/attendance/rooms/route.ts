import { LectureSessions } from "@/data/models/lecture-sessions";
import {
  apiRoute,
  validateBody,
  requirePositiveInt,
  apiSuccess,
} from "@/lib/api/handler";

export const POST = apiRoute()
  .use(
    validateBody((raw) => ({
      sessionId: requirePositiveInt(
        raw.sessionId,
        "sessionId",
        "Missing sessionId"
      ),
    }))
  )
  .handle(async (_req, { body }) => {
    const rooms = await LectureSessions.getAttendanceRooms(body.sessionId);
    return apiSuccess(rooms.map((room) => room.deviceUUID));
  });
