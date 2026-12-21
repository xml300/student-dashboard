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
import { isModuleEnabled } from "../../core/features";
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

  const attendanceEnabled = isModuleEnabled("attendance");
  const scheduleEnabled = isModuleEnabled("schedule");
  const devicesEnabled = isModuleEnabled("devices");

  const [student, summary, authorizedDevices] = await Promise.all([
    Students.getByUserId(user.id),
    attendanceEnabled || scheduleEnabled
      ? getStudentDashboardSummary(studentId)
      : Promise.resolve({
          totalClasses: 0,
          attendedClasses: 0,
          upcomingSessions: [],
          attendanceHistory: [],
        }),
    devicesEnabled
      ? AuthorizedDevices.getByUserId(user.id)
      : Promise.resolve([]),
  ]);

  if (!student) {
    throw new NotFoundError("Student not found");
  }

  const {
    totalClasses: total,
    attendedClasses: attended,
    upcomingSessions,
    attendanceHistory,
  } = summary;

  const missed = total - attended;
  const attendanceRate = total > 0 ? (attended / total) * 100 : 0;

  const attendanceStats = attendanceEnabled
    ? [
        { label: "Total Classes", value: total },
        { label: "Attended", value: attended },
        { label: "Missed", value: missed },
        { label: "Attendance Rate", value: `${attendanceRate.toFixed(0)}%` },
      ]
    : [];

  const attendanceNotifications = scheduleEnabled
    ? upcomingSessions.map((s) => ({
        message: `You have an attendance session in ${s.courses?.name}`,
        time: new Date(s.lecture_sessions.startedAt || "").toLocaleTimeString(),
      }))
    : [];

  const attendanceActivity = attendanceEnabled
    ? attendanceHistory.map((h) => ({
        detail: `${h.attendance_records.record === 1 ? "Marked present in" : "Missed class in"} ${h.courses?.name}`,
        time: `${new Date(h.lecture_sessions?.startedAt || "").toDateString()}, ${new Date(h.lecture_sessions?.startedAt || "").toLocaleTimeString()}`,
      }))
    : [];

  return sendSuccess(res, {
    regNo: user.matricNo,
    attendanceStats,
    attendanceNotifications,
    attendanceActivity,
    deviceInfo:
      devicesEnabled && authorizedDevices.length > 0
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

  const coursesEnabled = isModuleEnabled("courses");
  const devicesEnabled = isModuleEnabled("devices");
  const attendanceEnabled = isModuleEnabled("attendance");
  const scheduleEnabled = isModuleEnabled("schedule");

  const needCoursesForSessions = attendanceEnabled || scheduleEnabled;

  const [enrolledRows, device, attendanceRows] = await Promise.all([
    coursesEnabled || needCoursesForSessions
      ? Students.getEnrolledCourses(studentId)
      : Promise.resolve([]),
    devicesEnabled
      ? AuthorizedDevices.getLatestByUserId(user.id)
      : Promise.resolve(null),
    attendanceEnabled
      ? Students.getAttendanceHistory(studentId)
      : Promise.resolve([]),
  ]);

  const enrolledCodes = enrolledRows.map((c) => c.code);
  const sessions =
    needCoursesForSessions && enrolledCodes.length > 0
      ? await getLectureSessions(enrolledCodes)
      : [];

  return sendSuccess(res, {
    enrolledCourses: coursesEnabled ? enrolledRows : [],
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
    attendanceRecords: isModuleEnabled("attendance")
      ? summary.attendanceRate
      : null,
    numDevices: isModuleEnabled("devices") ? summary.numDevices : 0,
    activities: isModuleEnabled("activities") ? summary.recentActivities : [],
  });
});

// GET /api/v1/admin/dashboard/overview (replaces AdminOverviewPage RSC queries)
adminDashboardRouter.get("/overview", async (req, res) => {
  const user = req.user!;
  const coursesEnabled = isModuleEnabled("courses");
  const attendanceEnabled = isModuleEnabled("attendance");
  const devicesEnabled = isModuleEnabled("devices");
  const activitiesEnabled = isModuleEnabled("activities");

  const anyOverviewModule =
    coursesEnabled || attendanceEnabled || devicesEnabled || activitiesEnabled;

  if (user.roleId === UserRole.ADMIN) {
    if (!anyOverviewModule) {
      return sendSuccess(res, { scope: "admin", data: {} });
    }
    const raw = await getCampusAdminData();
    return sendSuccess(res, {
      scope: "admin",
      data: {
        totals: {
          students: raw.totalStudents,
          lecturers: raw.activeFaculty,
          ...(coursesEnabled ? { courses: raw.totalCourses } : {}),
          ...(devicesEnabled
            ? {
                devices: raw.authorizedDevices,
                activeDevices: raw.authorizedDeviceCount,
              }
            : {}),
        },
        ...(attendanceEnabled
          ? {
              attendance: {
                formatted: raw.attendance.display,
                numeric: raw.attendance.numeric,
              },
              trendData: raw.trendData,
            }
          : {}),
        ...(activitiesEnabled ? { recentActivities: raw.recentActivities } : {}),
        ...(coursesEnabled
          ? {
              courseOversight: raw.courseRows.map((c) => ({
                ...c,
                attendanceRate: attendanceEnabled ? c.attendanceRate : null,
              })),
            }
          : {}),
      },
    });
  }

  if (!anyOverviewModule) {
    return sendSuccess(res, { scope: "staff", data: {} });
  }

  const raw = await getStaffDashboardData(user.lecturerId ?? user.id);
  return sendSuccess(res, {
    scope: "staff",
    data: {
      totals: {
        students: raw.enrolledStudentsCount,
        lecturers: 1,
        ...(coursesEnabled ? { courses: raw.assignedCoursesCount } : {}),
        ...(attendanceEnabled ? { sessions: raw.sessionsHeldCount } : {}),
        ...(devicesEnabled ? { devices: raw.myDevicesCount } : {}),
      },
      ...(attendanceEnabled
        ? {
            attendance: {
              formatted: raw.attendance.display,
              numeric: raw.attendance.numeric,
            },
            trendData: raw.trendData,
          }
        : {}),
      ...(coursesEnabled
        ? {
            courses: raw.courseRows.map((c) => ({
              ...c,
              attendanceRate: attendanceEnabled ? c.attendanceRate : null,
            })),
            claimableCourses: raw.claimableCourses,
          }
        : {}),
      ...(devicesEnabled ? { deviceCount: raw.myDevicesCount } : {}),
    },
  });
});

// GET /api/v1/admin/dashboard/attendance-trend
if (isModuleEnabled("attendance")) {
  adminDashboardRouter.get("/attendance-trend", async (req, res) => {
    const range = String(req.query.range || "weekly");
    const trendData = await getTrendDataByRange();
    const trend =
      range === "monthly"
        ? trendData.monthly
        : range === "semester"
          ? trendData.semester
          : trendData.weekly;

    return sendSuccess(res, trend);
  });
}
