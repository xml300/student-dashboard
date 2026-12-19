import { LectureSessions } from "@/data/models/lecture-sessions";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

export const POST = createApiHandler(async (request) => {
  const { sessionId } = await request.json();
  if (!sessionId) {
    throw new BadRequestError("Missing sessionId");
  }
  const rooms = await LectureSessions.getAttendanceRooms(sessionId);
  return apiSuccess(rooms.map((room) => room.deviceUUID));
});
