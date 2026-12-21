import { getCurrentUserRequired } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import { Users } from "@/data/models/users";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { getCourseEnrollmentIds } from "@/data/queries/course";
import { getRecentSessionsForCourses } from "@/data/queries/profile";
import {
  createApiHandler,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const userSession = await getCurrentUserRequired();
  const lecturerId = userSession.lecturerId;
  const userId = userSession.id;

  if (!lecturerId) {
    throw new NotFoundError("No Lecturer Assigned");
  }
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

export const PATCH = createApiHandler(async (request) => {
  const userSession = await getCurrentUserRequired();
  const lecturerId = userSession.lecturerId;
  const { name } = await request.json();

  if (!lecturerId) {
    throw new NotFoundError("No Lecturer Assigned");
  }

  const lecturer = await Lecturers.getById(lecturerId);
  if (!lecturer) {
    throw new NotFoundError("Lecturer not found");
  }

  await Users.update(userSession.id, {
    username: name,
  });

  await Activities.create({
    userId: userSession.id,
    category: "User Management",
    action: "Profile updated",
    affectedItem: lecturerId.toString(),
    details: `Lecturer ${lecturerId} profile updated.`,
  });

  return apiSuccess({ message: "Profile updated successfully" });
});
