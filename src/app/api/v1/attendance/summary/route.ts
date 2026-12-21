import { LectureSessions } from "@/data/models/lecture-sessions";
import { Courses } from "@/data/models/courses";
import { isSessionClosed } from "@/lib/sessions";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async (request) => {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");

  if (!sessionId) {
    throw new BadRequestError("Missing sessionId");
  }

  const parsedSessionId = parseInt(sessionId, 10);
  if (Number.isNaN(parsedSessionId)) {
    throw new BadRequestError("Invalid sessionId");
  }

  const rooms = await LectureSessions.getAttendanceRooms(parsedSessionId);
  if (rooms.length === 0) {
    throw new NotFoundError("Room not found");
  }
  const room = rooms[0];

  if (!room.sessionId) {
    throw new NotFoundError("Room is not associated with a session");
  }

  const session = await LectureSessions.getById(parsedSessionId);
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (!session.courseCode) {
    throw new NotFoundError("Session is not associated with a course");
  }

  const course = await Courses.getById(session.courseCode);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const closed = isSessionClosed(session);
  const roomStatus = closed ? "closed" : "open";
  const sessionStatus = closed ? "closed" : "ongoing";

  return apiSuccess({
    room: { id: room.id, name: course.name, status: roomStatus },
    session: {
      id: session.id,
      name: course.name,
      time: session.startedAt,
      status: sessionStatus,
    },
  });
});
