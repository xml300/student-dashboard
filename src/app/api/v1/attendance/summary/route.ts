import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRooms,
  courses,
  lectureSessions,
} from "@/data/db/schema";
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

    const [row] = await db
      .select({
        room: attendanceRooms,
        session: lectureSessions,
        course: courses,
      })
      .from(attendanceRooms)
      .leftJoin(
        lectureSessions,
        eq(lectureSessions.id, attendanceRooms.sessionId)
      )
      .leftJoin(courses, eq(courses.code, lectureSessions.courseCode))
      .where(eq(attendanceRooms.sessionId, sessionId))
      .limit(1);

    if (!row) {
      throw new NotFoundError("Room not found");
    }

    const { room, session, course } = row;

    if (!room.sessionId) {
      throw new NotFoundError("Room is not associated with a session");
    }

    if (!session) {
      throw new NotFoundError("Session not found");
    }

    if (!session.courseCode) {
      throw new NotFoundError("Session is not associated with a course");
    }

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
