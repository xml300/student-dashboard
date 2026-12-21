import { Activities } from "@/data/models/activities";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AttendanceRecords } from "@/data/models/attendace-records";
import {
  getCourseAttendanceWithStudents,
  getLatestCourseSessionByCreatedAt,
} from "@/data/queries/course";
import {
  apiRoute,
  validateBody,
  requireNumber,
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

export const GET = apiRoute<{ courseId: string }>().handle(
  async (_req, { params }) => {
    const { courseId } = params;
    const latestSession = await getLatestCourseSessionByCreatedAt(courseId);

    if (!latestSession) {
      return apiSuccess([]);
    }
    const latestSessionId = latestSession.sessionId;

    const attendance = await getCourseAttendanceWithStudents(
      courseId,
      latestSessionId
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

export const POST = apiRoute<{ courseId: string }>()
  .use(
    validateBody((raw) => ({
      studentId: requireNumber(raw, "studentId"),
      sessionId: requireNumber(raw, "sessionId"),
      attendanceRecord: requireNumber(raw, "attendanceRecord"),
    }))
  )
  .handle(async (req, { params, body }) => {
    const user = await getCurrentUser();
    const { courseId } = params;
    const { studentId, sessionId, attendanceRecord } = body;

    const newRecord = await LectureSessions.markRecord(
      sessionId,
      studentId,
      attendanceRecord
    );
    const createdRecordId = Array.isArray(newRecord)
      ? newRecord[0]?.recordId
      : newRecord?.recordId;
    await Promise.all([
      Activities.create({
        userId: user?.id,
        courseCode: courseId,
        category: "User Management",
        action: "Attendance recorded",
        affectedItem: courseId,
        details: `Attendance for student ${studentId} in course ${courseId}`,
      }),
      recordAuditLog(req, user, {
        action: "attendance.recorded",
        entityType: "attendance",
        entityId: createdRecordId ?? `${sessionId}:${studentId}`,
        metadata: {
          courseCode: courseId,
          sessionId,
          studentId,
          record: attendanceRecord,
        },
      }),
    ]);

    return apiSuccess(newRecord, { status: 201 });
  });

export const PATCH = apiRoute()
  .use(
    validateBody((raw) => ({
      recordId: requireNumber(raw, "recordId"),
      attendanceRecord: requireNumber(raw, "attendanceRecord"),
    }))
  )
  .handle(async (req, { body }) => {
    const user = await getCurrentUser();
    const { recordId, attendanceRecord } = body;

    const record = await AttendanceRecords.getById(recordId);
    if (!record) {
      throw new NotFoundError("Record not found");
    }

    await AttendanceRecords.update(recordId, {
      record: attendanceRecord,
    });

    await recordAuditLog(req, user, {
      action: "attendance.updated",
      entityType: "attendance",
      entityId: recordId,
      metadata: {
        sessionId: record.sessionId,
        studentId: record.studentId,
        previousRecord: record.record,
        newRecord: attendanceRecord,
      },
    });

    return apiSuccess({ message: "Edit Successful" });
  });
