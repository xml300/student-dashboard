import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import { Users } from "@/data/models/users";
import { recordAuditLog } from "@/lib/audit";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { getCourseEnrollmentIds } from "@/data/queries/course";
import { getRecentSessionsForCourses } from "@/data/queries/profile";
import {
  lecturerRoute,
  validateBody,
  requireString,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = lecturerRoute().handle(async (_req, { user: userSession }) => {
  const { lecturerId, id: userId } = userSession;
  const user = await Users.getById(userId);
  const courseRows = await Lecturers.getCourses(lecturerId);

  const coursesData = await Promise.all(
    courseRows.map(async ({ courses: course }) => {
      const [enrollments, sessions] = await Promise.all([
        getCourseEnrollmentIds(course.code),
        LectureSessions.getByCourseId(course.code),
      ]);

      return {
        code: course.code,
        name: course.name,
        students: enrollments.length,
        sessions: sessions.length,
        attendanceRate: 0,
      };
    })
  );

  const devices = await AuthorizedDevices.getByUserId(userId);
  const devicesData = devices.map((device) => ({
    id: device.id,
    name: device.uuid,
    type: device.type,
    lastUsed: device.updatedAt,
    status: device.status,
    location: "",
  }));

  const courseIds = courseRows.map(({ courses: course }) => course.code);
  const recentSessionRows = await getRecentSessionsForCourses(courseIds, 5);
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
