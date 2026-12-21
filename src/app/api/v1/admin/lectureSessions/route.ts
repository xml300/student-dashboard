import { db } from "@/data/db";
import {
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { Courses } from "@/data/models/courses";
import { Activities } from "@/data/models/activities";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/api/handler";
import { AttendanceRecords } from "@/data/models/attendace-records";
import { AttendanceRooms } from "@/data/models/attendance-rooms";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  getSessionExpiry,
  isActiveDevice,
  isSessionOpen,
} from "@/lib/sessions";

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }
  const userId = user.id;

  const { courseId, duration } = await req.json();
  if (!courseId) {
    throw new BadRequestError("Missing courseId");
  }

  const course = await Courses.getByCode(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  // Guard: require at least one active authorized device before creating the session
  const devices = await AuthorizedDevices.getByUserId(userId);
  const activeDevices = devices.filter(isActiveDevice);
  if (activeDevices.length === 0) {
    throw new BadRequestError(
      "An active authorized device is required before opening an attendance window."
    );
  }

  // Prevent opening a second active window if one is already open for this course
  const [latestSession] = await db
    .select()
    .from(lectureSessions)
    .where(eq(lectureSessions.courseCode, course.code))
    .orderBy(desc(lectureSessions.startedAt))
    .limit(1);

  if (latestSession && isSessionOpen(latestSession)) {
    throw new ConflictError(
      "An attendance window is already open for this course. Close it before opening a new one."
    );
  }

  const sessionDuration =
    typeof duration === "number" && duration > 0
      ? Math.round(duration)
      : DEFAULT_SESSION_DURATION_MINUTES;

  const newSession = await LectureSessions.create({
    courseCode: course.code,
    duration: sessionDuration,
    status: "open",
    startedAt: new Date(),
  });

  await Activities.create({
    userId,
    category: "Course Management",
    action: "Created new lecture session",
    affectedItem: courseId,
    details: `Session ${newSession.id} opened for course ${courseId}`,
  });

  const students = await db
    .select()
    .from(studentEnrollments)
    .innerJoin(courses, eq(courses.code, studentEnrollments.courseCode))
    .where(eq(courses.code, courseId));

  const attendRecords = students.map((student) => ({
    sessionId: newSession.id,
    studentId: student.student_enrollments.studentId,
    record: 0,
  }));

  if (attendRecords.length > 0) {
    await AttendanceRecords.create(attendRecords);
  }

  const attendRooms = activeDevices.map((device) => ({
    sessionId: newSession.id,
    deviceUUID: device.uuid,
  }));

  await AttendanceRooms.create(attendRooms);

  return apiSuccess(
    {
      sessionId: newSession.id,
      sessionStartedAt: newSession.startedAt,
      courseCode: newSession.courseCode,
      status: newSession.status,
      duration: newSession.duration,
      expiresAt: getSessionExpiry(newSession),
    },
    { status: 201 }
  );
});
