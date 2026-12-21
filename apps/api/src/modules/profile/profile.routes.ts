import { Router } from "express";
import {
  Activities,
  AuthorizedDevices,
  Lecturers,
  Students,
  Users,
  getLecturerCoursesWithCounts,
  getRecentSessionsForLecturer,
} from "@attendiq/db";
import { NotFoundError, requireString } from "@attendiq/shared";
import { recordAuditLog } from "../../core/audit";
import { isModuleEnabled } from "../../core/features";
import { sendSuccess } from "../../core/response";
import {
  requireLecturer,
  requireStudent,
} from "../../core/middleware/auth";

export const profileRouter = Router();
export const adminProfileRouter = Router();

// GET /api/v1/profile (student profile)
profileRouter.get("/", requireStudent, async (req, res) => {
  const user = req.user!;
  const studentId = user.studentId!;
  const [userRow, enrolledCourses, device, attendanceRows] = await Promise.all([
    Users.getById(user.id),
    isModuleEnabled("courses")
      ? Students.getEnrolledCourses(studentId)
      : Promise.resolve([]),
    isModuleEnabled("devices")
      ? AuthorizedDevices.getLatestByUserId(user.id)
      : Promise.resolve(null),
    isModuleEnabled("attendance")
      ? Students.getAttendanceHistory(studentId)
      : Promise.resolve([]),
  ]);

  return sendSuccess(res, {
    id: user.id,
    username: userRow?.username ?? user.name,
    matricNo: user.matricNo ?? null,
    createdAt: userRow?.createdAt ?? user.createdAt,
    enrolledCourses,
    device: device ?? null,
    attendanceRows,
  });
});

// GET /api/v1/admin/profile
adminProfileRouter.get("/", requireLecturer, async (req, res) => {
  const userSession = req.user!;
  const lecturerId = userSession.lecturerId!;
  const userId = userSession.id;

  const coursesEnabled = isModuleEnabled("courses");
  const devicesEnabled = isModuleEnabled("devices");
  const sessionsEnabled =
    isModuleEnabled("attendance") || isModuleEnabled("schedule");

  const [user, courseStats, devices, recentSessionRows] = await Promise.all([
    Users.getById(userId),
    coursesEnabled
      ? getLecturerCoursesWithCounts(lecturerId)
      : Promise.resolve([]),
    devicesEnabled
      ? AuthorizedDevices.getByUserId(userId)
      : Promise.resolve([]),
    sessionsEnabled
      ? getRecentSessionsForLecturer(lecturerId, 5)
      : Promise.resolve([]),
  ]);

  const coursesData = courseStats.map((course) => ({
    code: course.code,
    name: course.name,
    students: Number(course.students ?? 0),
    sessions: Number(course.sessions ?? 0),
    attendanceRate: 0,
  }));

  const devicesData = devices.map((device) => ({
    id: device.id,
    name: device.uuid,
    type: device.type,
    lastUsed: device.updatedAt,
    status: device.status,
    location: "",
  }));

  const recentSessions = recentSessionRows.map((s) => ({
    ...s,
    attendance: 0,
    rate: 0,
  }));

  return sendSuccess(res, {
    id: lecturerId,
    name: user.username,
    department: "",
    email: "",
    phone: "",
    joinDate: user.createdAt,
    profileImage: "/default-profile.png",
    courses: coursesData,
    devices: devicesData,
    recentSessions,
  });
});

// PATCH /api/v1/admin/profile
adminProfileRouter.patch("/", requireLecturer, async (req, res) => {
  const userSession = req.user!;
  const lecturerId = userSession.lecturerId!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = requireString(body, "name", "Name is required");

  const lecturer = await Lecturers.getById(lecturerId);
  if (!lecturer) {
    throw new NotFoundError("Lecturer not found");
  }

  await Users.update(userSession.id, { username: name });

  await Promise.all([
    Activities.create({
      userId: userSession.id,
      category: "User Management",
      action: "Profile updated",
      affectedItem: lecturerId.toString(),
      details: `Lecturer ${lecturerId} profile updated.`,
    }),
    recordAuditLog(req, userSession, {
      action: "profile.updated",
      entityType: "user",
      entityId: userSession.id,
      metadata: {
        previousUsername: lecturer.username,
        newUsername: name,
      },
    }),
  ]);

  return sendSuccess(res, { message: "Profile updated successfully" });
});
