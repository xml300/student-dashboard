import { eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { lectureSessions, courses } from "../db/schema";

export async function getAdminScheduleSessions(courseCodes?: string[]) {
  if (courseCodes !== undefined && courseCodes.length === 0) {
    return [];
  }

  const baseQuery = db
    .select({
      id: lectureSessions.id,
      title: courses.name,
      startedAt: lectureSessions.startedAt,
      endedAt: lectureSessions.endedAt,
      duration: lectureSessions.duration,
      status: lectureSessions.status,
      courseCode: lectureSessions.courseCode,
    })
    .from(lectureSessions)
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code));

  if (courseCodes !== undefined) {
    return await baseQuery.where(inArray(lectureSessions.courseCode, courseCodes));
  }
  return await baseQuery;
}

export async function getAdminScheduleApiRows() {
  return await db
    .select({
      id: lectureSessions.id,
      title: courses.name,
      date: lectureSessions.startedAt,
      startTime: lectureSessions.startedAt,
      endTime: lectureSessions.endedAt,
      duration: lectureSessions.duration,
      status: lectureSessions.status,
      location: lectureSessions.location,
      courseName: courses.name,
      courseCode: courses.code,
    })
    .from(lectureSessions)
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code));
}
