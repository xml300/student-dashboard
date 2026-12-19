import { db } from "@/data/db";
import { lectureSessions, courses } from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { LectureSessions } from "@/data/models/lecture-sessions";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const schedule = await db
    .select({
      id: lectureSessions.id,
      title: courses.name,
      date: lectureSessions.createdAt,
      startTime: lectureSessions.startedAt,
      endTime: lectureSessions.endedAt,
      location: courses.name,
      type: courses.code,
      courseCode: courses.code,
    })
    .from(lectureSessions)
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code));

  const formatted = schedule.map((event) => ({
    ...event,
    date: event.date?.toISOString().split("T")[0],
    startTime: event.startTime?.toISOString().split("T")[1]?.slice(0, 5),
    endTime: event.endTime?.toISOString().split("T")[1]?.slice(0, 5),
    location: event.location || "",
  }));

  return apiSuccess(formatted);
});

export const POST = createApiHandler(async (req) => {
  const { courseId, sessionDatetime, duration } = await req.json();
  if (!courseId || !sessionDatetime || !duration) {
    throw new BadRequestError("Missing required fields");
  }

  const newSession = await LectureSessions.create({
    courseCode: courseId,
    startedAt: new Date(sessionDatetime),
    duration,
  });

  return apiSuccess(newSession, { status: 201 });
});

export const PUT = createApiHandler(async (req) => {
  const { sessionId, sessionDatetime, duration } = await req.json();
  if (!sessionId) {
    throw new BadRequestError("Missing sessionId");
  }

  const updatedSession = await LectureSessions.update(sessionId, {
    startedAt: new Date(sessionDatetime),
    duration,
  });

  return apiSuccess(updatedSession);
});

export const DELETE = createApiHandler(async (req) => {
  const { sessionId } = await req.json();
  if (!sessionId) {
    throw new BadRequestError("Missing sessionId");
  }

  await LectureSessions.delete(sessionId);
  return apiSuccess({ deleted: true });
});
