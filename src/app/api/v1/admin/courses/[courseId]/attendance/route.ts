import { db } from "@/data/db";
import { and, desc, eq } from "drizzle-orm";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  students,
  users,
} from "@/data/db/schema";
import { Activities } from "@/data/models/activities";
import { getCurrentUser } from "@/lib/auth";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AttendanceRecords } from "@/data/models/attendace-records";
import {
  createApiHandler,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

interface AttendanceRecord {
  studentId: number | null;
  studentName: string;
  matricNo: string;
  attendanceRecord: number | null;
  time: Date | null;
}

export const GET = createApiHandler<{ courseId: string }>(
  async (_req, { params }) => {
    const { courseId } = await params;
    const latestSession = await db
      .select({ sessionId: lectureSessions.id })
      .from(lectureSessions)
      .innerJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(eq(courses.code, courseId))
      .orderBy(desc(lectureSessions.createdAt))
      .limit(1);

    if (!latestSession.length) {
      return apiSuccess([]);
    }
    const latestSessionId = latestSession[0].sessionId;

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
      .where(
        and(
          eq(courses.code, courseId),
          eq(attendanceRecords.sessionId, latestSessionId)
        )
      );

    const uniqueAttendance = Object.values(
      attendance.reduce(
        (acc, record) => {
          acc[record.recordId] = record;
          return acc;
        },
        {} as Record<number, (typeof attendance)[0]>
      )
    );

    const groupedBySession = uniqueAttendance.reduce(
      (acc, record) => {
        const { sessionId, sessionCreatedAt, recordId, ...rest } = record;
        if (sessionId !== null) {
          if (!acc[sessionId]) {
            acc[sessionId] = {
              id: sessionId,
              recordId,
              date: sessionCreatedAt,
              session: `Session ${sessionId}`,
              records: [],
            };
          }
          acc[sessionId].records.push({
            studentId: rest.studentId,
            studentName: rest.username || rest.matricNo,
            matricNo: rest.matricNo,
            attendanceRecord: rest.record,
            time: rest.recordedAt,
          });
        }
        return acc;
      },
      {} as Record<
        number,
        {
          id: number;
          recordId: number;
          date: Date | null;
          session: string;
          records: AttendanceRecord[];
        }
      >
    );

    return apiSuccess(Object.values(groupedBySession));
  }
);

export const POST = createApiHandler<{ courseId: string }>(
  async (req, { params }) => {
    const user = await getCurrentUser();
    const { courseId } = await params;
    const { studentId, sessionId, attendanceRecord } = await req.json();

    const newRecord = await LectureSessions.markRecord(
      sessionId,
      studentId,
      attendanceRecord
    );
    await Activities.create({
      userId: user?.id,
      category: "User Management",
      action: "Attendance recorded",
      affectedItem: courseId,
      details: `Attendance for student ${studentId} in course ${courseId}`,
    });

    return apiSuccess(newRecord, { status: 201 });
  }
);

export const PATCH = createApiHandler(async (request) => {
  const { recordId, attendanceRecord } = await request.json();

  const record = await AttendanceRecords.getById(recordId);
  if (!record) {
    throw new NotFoundError("Record not found");
  }

  await AttendanceRecords.update(recordId, {
    record: attendanceRecord,
  });

  return apiSuccess({ message: "Edit Successful" });
});
