import { Router } from "express";
import {
  getCourseAttendanceWithStudents,
  getCourseSessionsDesc,
} from "@attendiq/db";
import { AttendanceStatus } from "@attendiq/shared";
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

  const records = uniqueAttendance.map((record) => {
    const isPresent = record.record === AttendanceStatus.PRESENT;
    const isLate = record.record === AttendanceStatus.LATE;
    const isExcused =
      record.record === AttendanceStatus.EXCUSED || record.record === null;
    const status = isPresent
      ? "Present"
      : isLate
        ? "Late"
        : isExcused
          ? "Excused"
          : "Absent";

    return {
      date: record.sessionCreatedAt,
      studentName: record.username || record.matricNo,
      studentId: record.studentId,
      matricNo: record.matricNo,
      scheduledTime: record.sessionCreatedAt,
      checkInTime: isPresent || isLate ? record.recordedAt : null,
      status,
      notes: "",
    };
  });

  const studentsEnrolled = new Set(records.map((r) => r.studentId)).size;
  const sessionsHeld = sessions.length;
  const totalAbsences = records.filter((r) => r.status === "Absent").length;
  const totalLate = records.filter((r) => r.status === "Late").length;
  const attendedCount = records.filter(
    (r) => r.status === "Present" || r.status === "Late"
  ).length;
  const avgAttendance =
    sessionsHeld > 0 && records.length > 0
      ? Math.round((attendedCount / records.length) * 100)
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
