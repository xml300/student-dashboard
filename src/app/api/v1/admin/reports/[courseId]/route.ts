import { db } from "@/data/db";
import { eq, desc } from "drizzle-orm";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  students,
  users,
} from "@/data/db/schema";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler<{ courseId: string }>(
  async (_req, { params }) => {
    const { courseId } = await params;

    const sessions = await db
      .select({
        sessionId: lectureSessions.id,
        sessionDatetime: lectureSessions.startedAt,
      })
      .from(lectureSessions)
      .innerJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(eq(courses.code, courseId))
      .orderBy(desc(lectureSessions.startedAt));

    if (sessions.length === 0) {
      return apiSuccess({ records: [], summary: {} });
    }

    const attendance = await db
      .select({
        recordId: attendanceRecords.id,
        sessionId: attendanceRecords.sessionId,
        studentId: attendanceRecords.studentId,
        record: attendanceRecords.record,
        recordedAt: attendanceRecords.recordedAt,
        sessionCreatedAt: lectureSessions.createdAt,
        username: users.username,
        matricNo: students.matricNo,
      })
      .from(attendanceRecords)
      .innerJoin(
        lectureSessions,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .innerJoin(students, eq(attendanceRecords.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .innerJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(eq(courses.code, courseId));

    const uniqueAttendance = Object.values(
      attendance.reduce(
        (acc, record) => {
          acc[record.recordId] = record;
          return acc;
        },
        {} as Record<number, (typeof attendance)[0]>
      )
    );

    const records = uniqueAttendance.map((record) => ({
      date: record.sessionCreatedAt,
      studentName: record.username || record.matricNo,
      studentId: record.studentId,
      matricNo: record.matricNo,
      scheduledTime: record.sessionCreatedAt,
      checkInTime: record.recordedAt,
      status:
        record.record === 1
          ? "Present"
          : record.record === 0
            ? "Absent"
            : record.record === null
              ? "Excused"
              : "",
      notes: "",
    }));

    const studentsEnrolled = new Set(records.map((r) => r.studentId)).size;
    const sessionsHeld = sessions.length;
    const totalAbsences = records.filter(
      (r) =>
        r.status === "Absent (Unexcused)" || r.status === "Absent (Excused)"
    ).length;
    const totalLate = records.filter((r) => r.status === "Late").length;
    const presentCount = records.filter((r) => r.status === "Present").length;
    const avgAttendance =
      sessionsHeld > 0 && records.length > 0
        ? Math.round((presentCount / records.length) * 100)
        : 0;

    const summary = {
      studentsEnrolled,
      sessionsHeld,
      avgAttendance,
      totalAbsences,
      totalLate,
    };

    return apiSuccess({ records, summary });
  }
);
