import { Router } from "express";
import {
  AuthorizedDevices,
  Students,
  getAdminDashboardApiSummary,
  getCampusAdminData,
  getLectureSessions,
  getStaffDashboardData,
  getStudentDashboardSummary,
  getTrendDataByRange,
} from "@attendiq/db";
import { NotFoundError, UserRole } from "@attendiq/shared";
import { sendSuccess } from "../../core/response";
import {
  requireStudent,
} from "../../core/middleware/auth";

export const dashboardRouter = Router();
export const adminDashboardRouter = Router();

// GET /api/v1/dashboard (existing summary endpoint)
dashboardRouter.get("/", requireStudent, async (req, res) => {
  const user = req.user!;
  const studentId = user.studentId!;

  const [
    student,
    {
      totalClasses: total,
      attendedClasses: attended,
      upcomingSessions,
      attendanceHistory,
    },
    authorizedDevices,
  ] = await Promise.all([
    Students.getByUserId(user.id),
    getStudentDashboardSummary(studentId),
    AuthorizedDevices.getByUserId(user.id),
  ]);

  if (!student) {
    throw new NotFoundError("Student not found");
  }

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

  return sendSuccess(res, {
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

// GET /api/v1/dashboard/overview (replaces StudentDashboardPage RSC queries)
dashboardRouter.get("/overview", requireStudent, async (req, res) => {
  const user = req.user!;
  const studentId = user.studentId!;

  const [enrolledRows, device, attendanceRows] = await Promise.all([
    Students.getEnrolledCourses(studentId),
    AuthorizedDevices.getLatestByUserId(user.id),
    Students.getAttendanceHistory(studentId),
  ]);

  const enrolledCodes = enrolledRows.map((c) => c.code);
  const sessions = await getLectureSessions(enrolledCodes);

  return sendSuccess(res, {
    enrolledCourses: enrolledRows,
    device: device ?? null,
    attendanceRows,
    sessions,
  });
});

// GET /api/v1/admin/dashboard (existing admin summary endpoint)
adminDashboardRouter.get("/", async (_req, res) => {
  const summary = await getAdminDashboardApiSummary();

  return sendSuccess(res, {
    numStudents: summary.numStudents,
    attendanceRecords: summary.attendanceRate,
    numDevices: summary.numDevices,
    activities: summary.recentActivities,
  });
});

// GET /api/v1/admin/dashboard/overview (replaces AdminOverviewPage RSC queries)
adminDashboardRouter.get("/overview", async (req, res) => {
  const user = req.user!;
  if (user.roleId === UserRole.ADMIN) {
    const data = await getCampusAdminData();
    return sendSuccess(res, { scope: "admin", data });
  }

  const data = await getStaffDashboardData(user.lecturerId ?? user.id);
  return sendSuccess(res, { scope: "staff", data });
});

// GET /api/v1/admin/dashboard/attendance-trend
adminDashboardRouter.get(
  "/attendance-trend",
  async (req, res) => {
    const range = String(req.query.range || "weekly");
    const trendData = await getTrendDataByRange();
    const trend =
      range === "monthly"
        ? trendData.monthly
        : range === "semester"
          ? trendData.semester
          : trendData.weekly;

    return sendSuccess(res, trend);
  }
);
