import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import { Users } from "@/data/models/users";
import { recordAuditLog } from "@/lib/audit";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import {
  getLecturerCoursesWithCounts,
  getRecentSessionsForLecturer,
} from "@/data/queries/profile";
import {
  lecturerRoute,
  validateBody,
  requireString,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = lecturerRoute().handle(async (_req, { user: userSession }) => {
  const { lecturerId, id: userId } = userSession;

  const [user, courseStats, devices, recentSessionRows] = await Promise.all([
    Users.getById(userId),
    getLecturerCoursesWithCounts(lecturerId),
    AuthorizedDevices.getByUserId(userId),
    getRecentSessionsForLecturer(lecturerId, 5),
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

  return apiSuccess({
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

export const PATCH = lecturerRoute()
  .use(
    validateBody((raw) => ({
      name: requireString(raw, "name", "Name is required"),
    }))
  )
  .handle(async (req, { user: userSession, body }) => {
    const { lecturerId } = userSession;
    const { name } = body;

    const lecturer = await Lecturers.getById(lecturerId);
    if (!lecturer) {
      throw new NotFoundError("Lecturer not found");
    }

    await Users.update(userSession.id, {
      username: name,
    });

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

    return apiSuccess({ message: "Profile updated successfully" });
  });
