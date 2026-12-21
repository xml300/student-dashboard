import { Students } from "@/data/models/students";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AttendanceStatus } from "@/types/attendance";
import { isSessionClosed } from "@/lib/sessions";
import {
  studentRoute,
  validateBody,
  requireString,
  requirePositiveInt,
  apiSuccess,
  BadRequestError,
  NotFoundError,
  ConflictError,
} from "@/lib/api/handler";

export const POST = studentRoute()
  .use(
    validateBody((raw) => {
      if (!raw.uuid || !raw.sessionId) {
        throw new BadRequestError("Missing uuid or sessionId");
      }
      return {
        uuid: requireString(raw, "uuid", "Missing uuid or sessionId"),
        sessionId: requirePositiveInt(
          raw.sessionId,
          "sessionId",
          "Missing uuid or sessionId"
        ),
      };
    })
  )
  .handle(async (_req, { user, body }) => {
    const { sessionId } = body;

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Session not found");
    }

    if (isSessionClosed(session)) {
      throw new BadRequestError("Attendance window is closed");
    }

    const student = await Students.getById(user.studentId);
    if (!student) {
      throw new NotFoundError("Student not found");
    }

    const studentId = student.students.id;
    const existingRecord = await LectureSessions.getRecordByStudentId(
      sessionId,
      studentId
    );
    if (existingRecord) {
      throw new ConflictError("Attendance already marked");
    }

    await LectureSessions.markRecord(
      sessionId,
      studentId,
      AttendanceStatus.PRESENT
    );

    return apiSuccess({ marked: true });
  });
