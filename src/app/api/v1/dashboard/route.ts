import { getCurrentUser } from "@/lib/auth";
import { Students } from "@/data/models/students";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { getStudentDashboardSummary } from "@/data/queries/student";
import {
  createApiHandler,
  apiSuccess,
  ForbiddenError,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const user = await getCurrentUser();
  if (!user || !user.studentId) {
    throw new ForbiddenError("Forbidden");
  }
  const studentId = user.studentId;

  const student = await Students.getByUserId(user.id);
  if (!student) {
    throw new NotFoundError("Student not found");
  }

  const [
    { totalClasses: total, attendedClasses: attended, upcomingSessions, attendanceHistory },
    authorizedDevices,
  ] = await Promise.all([
    getStudentDashboardSummary(studentId),
    AuthorizedDevices.getByUserId(user.id),
  ]);

  const missed = total - attended;
  const attendanceRate = total > 0 ? (attended / total) * 100 : 0;

  const attendanceStats = [
    { label: "Total Classes", value: total },
    { label: "Attended", value: attended },
    { label: "Missed", value: missed },
    { label: "Attendance Rate", value: `${attendanceRate.toFixed(0)}%` },
  ];

  const attendanceNotifications = upcomingSessions.map((s) => ({
    message: `You have an attendance session in ${s.courses?.name}`,
    time: new Date(s.lecture_sessions.startedAt || "").toLocaleTimeString(),
  }));

  const attendanceActivity = attendanceHistory.map((h) => ({
    detail: `${h.attendance_records.record === 1 ? "Marked present in" : "Missed class in"} ${h.courses?.name}`,
    time: `${new Date(h.lecture_sessions?.startedAt || "").toDateString()}, ${new Date(h.lecture_sessions?.startedAt || "").toLocaleTimeString()}`,
  }));

  return apiSuccess({
    regNo: user.matricNo,
    attendanceStats,
    attendanceNotifications,
    attendanceActivity,
    deviceInfo:
      authorizedDevices.length > 0
        ? {
            name: authorizedDevices[0].type,
            id: authorizedDevices[0].uuid,
            lastActive: new Date(
              authorizedDevices[0].updatedAt || ""
            ).toLocaleString(),
          }
        : null,
  });
});
