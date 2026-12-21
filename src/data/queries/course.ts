import { count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceRecords,
  courseAssignments,
  lectureSessions,
  studentEnrollments,
  students,
  users,
} from "../db/schema";

export async function getCourseAssignmentsByCodes(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: courseAssignments.courseCode,
      assigneeId: courseAssignments.assigneeId,
      lecturerName: users.username,
    })
    .from(courseAssignments)
    .leftJoin(users, eq(courseAssignments.assigneeId, users.id))
    .where(inArray(courseAssignments.courseCode, courseCodes));
}

export async function getCourseLecturers(courseCode: string) {
  return await db
    .select({
      assigneeId: courseAssignments.assigneeId,
      username: users.username,
    })
    .from(courseAssignments)
    .leftJoin(users, eq(courseAssignments.assigneeId, users.id))
    .where(eq(courseAssignments.courseCode, courseCode));
}

export async function getCourseSessionCounts(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: lectureSessions.courseCode,
      sessions: count(lectureSessions.id),
    })
    .from(lectureSessions)
    .where(inArray(lectureSessions.courseCode, courseCodes))
    .groupBy(lectureSessions.courseCode);
}

export async function getCourseAttendanceAggregates(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: lectureSessions.courseCode,
      total: count(attendanceRecords.id),
      present: sql<number>`coalesce(sum(case when ${attendanceRecords.record} = 1 then 1 else 0 end), 0)::int`,
    })
    .from(attendanceRecords)
    .innerJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .where(inArray(lectureSessions.courseCode, courseCodes))
    .groupBy(lectureSessions.courseCode);
}

export async function getCourseEnrolledStudents(courseCode: string) {
  return await db
    .select({
      studentId: students.id,
      matricNo: students.matricNo,
      username: users.username,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(studentEnrollments.courseCode, courseCode));
}

export async function getCourseEnrollmentIds(courseCode: string) {
  return await db
    .select({ studentId: studentEnrollments.studentId })
    .from(studentEnrollments)
    .where(eq(studentEnrollments.courseCode, courseCode));
}

export async function getCourseSessionsDesc(courseCode: string) {
  return await db
    .select()
    .from(lectureSessions)
    .where(eq(lectureSessions.courseCode, courseCode))
    .orderBy(desc(lectureSessions.startedAt));
}

export async function getAttendanceRecordsBySessionIds(sessionIds: number[]) {
  if (sessionIds.length === 0) return [];
  return await db
    .select()
    .from(attendanceRecords)
    .where(inArray(attendanceRecords.sessionId, sessionIds));
}

export async function getAttendanceRecordsByStudentId(studentId: number) {
  return await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.studentId, studentId));
}
