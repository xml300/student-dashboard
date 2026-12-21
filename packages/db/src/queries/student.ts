import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  students,
  users,
} from "../db/schema";

export async function getStudentDashboardSummary(studentId: number) {
  const [countsResult, upcomingSessions, attendanceHistory] = await Promise.all([
    db.execute<{ total_classes: number; attended_classes: number }>(sql`
      SELECT
        (SELECT count(*)::int FROM ${lectureSessions}) AS total_classes,
        (SELECT count(*)::int FROM ${attendanceRecords} WHERE ${attendanceRecords.studentId} = ${studentId} AND ${attendanceRecords.record} = 1) AS attended_classes
    `),
    db
      .select()
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .orderBy(lectureSessions.startedAt)
      .limit(2),
    db
      .select()
      .from(attendanceRecords)
      .leftJoin(
        lectureSessions,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(eq(attendanceRecords.studentId, studentId))
      .orderBy(lectureSessions.startedAt)
      .limit(4),
  ]);

  const counts = countsResult.rows[0];
  return {
    totalClasses: Number(counts?.total_classes ?? 0),
    attendedClasses: Number(counts?.attended_classes ?? 0),
    upcomingSessions,
    attendanceHistory,
  };
}

export async function getAllStudentsSummary() {
  return await db
    .select({
      studentId: students.id,
      username: users.username,
      matricNo: students.matricNo,
    })
    .from(students)
    .leftJoin(users, eq(students.userId, users.id));
}
