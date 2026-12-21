import { and, count, eq } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  students,
  users,
} from "../db/schema";

export async function getStudentDashboardSummary(studentId: number) {
  const [
    [totalClassesResult],
    [attendedClassesResult],
    upcomingSessions,
    attendanceHistory,
  ] = await Promise.all([
    db.select({ value: count() }).from(lectureSessions),
    db
      .select({ value: count() })
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, studentId),
          eq(attendanceRecords.record, 1)
        )
      ),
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

  return {
    totalClasses: totalClassesResult.value,
    attendedClasses: attendedClassesResult.value,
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
