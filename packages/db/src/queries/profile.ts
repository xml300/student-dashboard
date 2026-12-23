import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  courses,
  courseAssignments,
  lectureSessions,
  studentEnrollments,
  students,
  authorizedDevices,
  attendanceRecords,
} from "../db/schema";
import { Courses } from "../models/courses";

export async function getAdminProfileStats() {
  const [
    allCourses,
    allStudents,
    allDevices,
    recentSessionRows,
    allRecords,
    allEnrollments,
  ] = await Promise.all([
    Courses.get(),
    db.select({ id: students.id }).from(students),
    db.select({ uuid: authorizedDevices.uuid }).from(authorizedDevices),
    db
      .select({
        id: lectureSessions.id,
        courseCode: lectureSessions.courseCode,
        startedAt: lectureSessions.startedAt,
        courseName: courses.name,
      })
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .orderBy(desc(lectureSessions.startedAt))
      .limit(6),
    db
      .select({
        sessionId: attendanceRecords.sessionId,
        record: attendanceRecords.record,
      })
      .from(attendanceRecords),
    db
      .select({ courseCode: studentEnrollments.courseCode })
      .from(studentEnrollments),
  ]);

  return {
    allCourses,
    allStudents,
    allDevices,
    recentSessionRows,
    allRecords,
    allEnrollments,
  };
}

export async function getLecturerProfileStats(
  userId: number,
  lecturerAssigneeId: number
) {
  const assignedRows = await db
    .select({
      code: courses.code,
      name: courses.name,
      status: courses.status,
    })
    .from(courses)
    .innerJoin(
      courseAssignments,
      eq(courseAssignments.courseCode, courses.code)
    )
    .where(eq(courseAssignments.assigneeId, lecturerAssigneeId));

  const courseCodes = assignedRows.map((c) => c.code);
  const [myDevices, sessionRows, enrollmentRows] = await Promise.all([
    db
      .select({ uuid: authorizedDevices.uuid })
      .from(authorizedDevices)
      .where(eq(authorizedDevices.userId, userId)),
    courseCodes.length > 0
      ? db
          .select({
            id: lectureSessions.id,
            courseCode: lectureSessions.courseCode,
            startedAt: lectureSessions.startedAt,
          })
          .from(lectureSessions)
          .where(inArray(lectureSessions.courseCode, courseCodes))
          .orderBy(desc(lectureSessions.startedAt))
          .limit(6)
      : Promise.resolve([]),
    courseCodes.length > 0
      ? db
          .select({ courseCode: studentEnrollments.courseCode })
          .from(studentEnrollments)
          .where(inArray(studentEnrollments.courseCode, courseCodes))
      : Promise.resolve([]),
  ]);

  const sessionIds = sessionRows.map((s) => s.id);
  const recordRows =
    sessionIds.length > 0
      ? await db
          .select({
            sessionId: attendanceRecords.sessionId,
            record: attendanceRecords.record,
          })
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.sessionId, sessionIds))
      : [];

  return {
    assignedRows,
    myDevices,
    sessionRows,
    enrollmentRows,
    recordRows,
  };
}

export async function getRecentSessionsForCourses(
  courseCodes: string[],
  limit = 5
) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      id: lectureSessions.id,
      course: lectureSessions.courseCode,
      date: lectureSessions.startedAt,
      time: lectureSessions.startedAt,
    })
    .from(lectureSessions)
    .where(inArray(lectureSessions.courseCode, courseCodes))
    .orderBy(desc(lectureSessions.startedAt))
    .limit(limit);
}

export async function getLecturerCoursesWithCounts(lecturerId: number) {
  return await db
    .select({
      code: courses.code,
      name: courses.name,
      students: sql<number>`(SELECT count(*)::int FROM ${studentEnrollments} WHERE ${studentEnrollments.courseCode} = ${courses.code})`,
      sessions: sql<number>`(SELECT count(*)::int FROM ${lectureSessions} WHERE ${lectureSessions.courseCode} = ${courses.code})`,
    })
    .from(courseAssignments)
    .innerJoin(courses, eq(courseAssignments.courseCode, courses.code))
    .where(eq(courseAssignments.assigneeId, lecturerId));
}

export async function getRecentSessionsForLecturer(
  lecturerId: number,
  limit = 5
) {
  return await db
    .select({
      id: lectureSessions.id,
      course: lectureSessions.courseCode,
      date: lectureSessions.startedAt,
      time: lectureSessions.startedAt,
    })
    .from(lectureSessions)
    .innerJoin(
      courseAssignments,
      eq(courseAssignments.courseCode, lectureSessions.courseCode)
    )
    .where(eq(courseAssignments.assigneeId, lecturerId))
    .orderBy(desc(lectureSessions.startedAt))
    .limit(limit);
}
