import { Courses } from "@/data/models/courses";
import { Activities } from "@/data/models/activities";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { recordAuditLog } from "@/lib/audit";
import {
  getCourseEnrollmentIds,
  getLatestCourseSession,
} from "@/data/queries/course";
import {
  authRoute,
  validateBody,
  requireString,
  optionalNumber,
  apiSuccess,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/lib/api/handler";
import { AttendanceRecords } from "@/data/models/attendace-records";
import { AttendanceRooms } from "@/data/models/attendance-rooms";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  getSessionExpiry,
  isActiveDevice,
  isSessionOpen,
} from "@/lib/sessions";

export const POST = authRoute()
  .use(
    validateBody((raw) => ({
      courseId: requireString(raw, "courseId", "Missing courseId"),
      duration: optionalNumber(raw, "duration"),
    }))
  )
  .handle(async (req, { user, body }) => {
    const userId = user.id;
    const { courseId, duration } = body;

    const course = await Courses.getByCode(courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    const devices = await AuthorizedDevices.getByUserId(userId);
    const activeDevices = devices.filter(isActiveDevice);
    if (activeDevices.length === 0) {
      throw new BadRequestError(
        "An active authorized device is required before opening an attendance window."
      );
    }

    const latestSession = await getLatestCourseSession(course.code);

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

    await Promise.all([
      Activities.create({
        userId,
        courseCode: courseId,
        category: "Course Management",
        action: "Created new lecture session",
        affectedItem: courseId,
        details: `Session ${newSession.id} opened for course ${courseId}`,
      }),
      recordAuditLog(req, user, {
        action: "session.opened",
        entityType: "session",
        entityId: newSession.id,
        metadata: { courseCode: courseId, duration: sessionDuration },
      }),
    ]);

    const enrollments = await getCourseEnrollmentIds(courseId);

    const attendRecords = enrollments.map((enrollment) => ({
      sessionId: newSession.id,
      studentId: enrollment.studentId,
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
