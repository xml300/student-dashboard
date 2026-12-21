import { getCurrentUser } from "@/lib/auth";
import { Students } from "@/data/models/students";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AttendanceStatus } from "@/types/attendance";
import { isSessionClosed } from "@/lib/sessions";
import {
  createApiHandler,
  apiSuccess,
  ForbiddenError,
  BadRequestError,
  NotFoundError,
  ConflictError,
} from "@/lib/api/handler";

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user || !user.studentId) {
    throw new ForbiddenError("Forbidden");
  }

  const { uuid, sessionId } = await req.json();
  if (!uuid || !sessionId) {
    throw new BadRequestError("Missing uuid or sessionId");
  }

  const session = await LectureSessions.getById(Number(sessionId));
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
