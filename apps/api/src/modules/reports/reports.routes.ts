import { Router } from "express";
import {
  getCourseAttendanceWithStudents,
  getCourseSessionsDesc,
} from "@attendiq/db";
import { sendSuccess } from "@/lib/response";
import { courseIdParamsSchema } from "@/lib/schemas";
import { getValidated, validate } from "@/middleware/validate";

export const adminReportsRouter = Router();

adminReportsRouter.get(
  "/:courseId",
  validate(courseIdParamsSchema),
  async (req, res) => {
    const {
      params: { courseId },
    } = getValidated(req, courseIdParamsSchema);
  const sessions = await getCourseSessionsDesc(courseId);

  if (sessions.length === 0) {
    return sendSuccess(res, { records: [], summary: {} });
  }

  const attendance = await getCourseAttendanceWithStudents(courseId);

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
  const totalAbsences = records.filter((r) => r.status === "Absent").length;
  const totalLate = 0;
  const presentCount = records.filter((r) => r.status === "Present").length;
  const avgAttendance =
    sessionsHeld > 0 && records.length > 0
      ? Math.round((presentCount / records.length) * 100)
      : 0;

  return sendSuccess(res, {
    records,
    summary: {
      studentsEnrolled,
      sessionsHeld,
      avgAttendance,
      totalAbsences,
      totalLate,
    },
  });
});
