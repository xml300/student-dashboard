import { LectureSessions } from "@/data/models/lecture-sessions";
import { Courses } from "@/data/models/courses";
import { isSessionClosed } from "@/lib/sessions";
import {
  apiRoute,
  validateQuery,
  requirePositiveInt,
  apiSuccess,
  BadRequestError,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = apiRoute()
  .use(
    validateQuery((searchParams) => {
      const sessionId = searchParams.get("sessionId");
      if (!sessionId) {
        throw new BadRequestError("Missing sessionId");
      }
      return {
        sessionId: requirePositiveInt(sessionId, "sessionId"),
      };
    })
  )
  .handle(async (_req, { query }) => {
    const { sessionId } = query;

    const rooms = await LectureSessions.getAttendanceRooms(sessionId);
    if (rooms.length === 0) {
      throw new NotFoundError("Room not found");
    }
    const room = rooms[0];

    if (!room.sessionId) {
      throw new NotFoundError("Room is not associated with a session");
    }

    const session = await LectureSessions.getById(sessionId);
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
