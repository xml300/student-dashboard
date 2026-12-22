import { Router } from "express";
import { eq } from "drizzle-orm";
import {
  Activities,
  AttendanceRecords,
  AttendanceRooms,
  Courses,
  LectureSessions,
  Lecturers,
  AuthorizedDevices,
  Students,
  attendanceRooms,
  courses,
  db,
  getCampusAdminData,
  getCourseApiOverview,
  getCourseAttendanceWithStudents,
  getCourseEnrollmentIds,
  getCourseSessionsDesc,
  getLatestCourseSession,
  getLectureSessions,
  getRecentSessionsForLecturer,
  getStaffDashboardData,
  getTrendDataByRange,
  lectureSessions,
} from "@attendiq/db";
import {
  AttendanceStatus,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UserRole,
  optionalNumber,
  requireCanonicalCourseId,
  requirePositiveInt,
  requireString,
} from "@attendiq/shared";
import { recordAuditLog } from "../../core/audit";
import { sendSuccess } from "../../core/response";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  getSessionExpiry,
  isActiveDevice,
  isSessionClosed,
  isSessionOpen,
} from "../../core/sessions";
import {
  requireAuth,
  requireStudent,
} from "../../core/middleware/auth";

export const attendanceRouter = Router();
export const adminAttendanceRouter = Router();
export const adminLectureSessionsRouter = Router();

// --- Option A Self-Fetching Student Attendance Endpoints ---

// GET /api/v1/attendance/student/dashboard
attendanceRouter.get("/student/dashboard", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const [enrolledRows, attendanceRows] = await Promise.all([
    Students.getEnrolledCourses(studentId),
    Students.getAttendanceHistory(studentId),
  ]);
  const enrolledCodes = enrolledRows.map((c) => c.code);
  const sessions =
    enrolledCodes.length > 0 ? await getLectureSessions(enrolledCodes) : [];

  return sendSuccess(res, {
    attendanceRows,
    sessions,
    courseNames: Object.fromEntries(enrolledRows.map((c) => [c.code, c.name])),
  });
});

// GET /api/v1/attendance/student/courses/summary
attendanceRouter.get(
  "/student/courses/summary",
  requireStudent,
  async (req, res) => {
    const studentId = req.user!.studentId!;
    const [enrolledRows, attendanceRows] = await Promise.all([
      Students.getEnrolledCourses(studentId),
      Students.getAttendanceHistory(studentId),
    ]);
    const enrolledCodes = enrolledRows.map((c) => c.code);
    const sessions =
      enrolledCodes.length > 0 ? await getLectureSessions(enrolledCodes) : [];

    return sendSuccess(res, {
      attendanceRows,
      sessions,
    });
  }
);

// GET /api/v1/attendance/student/courses/:courseId
attendanceRouter.get(
  "/student/courses/:courseId",
  requireStudent,
  async (req, res) => {
    const courseId = requireCanonicalCourseId(req.params.courseId);
    const [overview, sessions, attendance] = await Promise.all([
      getCourseApiOverview(courseId),
      getCourseSessionsDesc(courseId),
      getCourseAttendanceWithStudents(courseId),
    ]);

    return sendSuccess(res, {
      overview,
      sessions,
      attendance,
    });
  }
);

// --- Option A Self-Fetching Admin / Lecturer Attendance Endpoints ---

// GET /api/v1/admin/attendance/overview
adminAttendanceRouter.get("/overview", async (req, res) => {
  const user = req.user!;
  if (user.roleId === UserRole.ADMIN) {
    const raw = await getCampusAdminData();
    return sendSuccess(res, {
      scope: "admin",
      attendance: {
        formatted: raw.attendance.display,
        numeric: raw.attendance.numeric,
      },
      trendData: raw.trendData,
      sessionsHeldCount: raw.courseRows.reduce(
        (acc, c) => acc + c.sessionsCount,
        0
      ),
      recentSessions: [],
    });
  }

  const lecturerId = user.lecturerId ?? user.id;
  const [raw, recentSessions] = await Promise.all([
    getStaffDashboardData(lecturerId),
    getRecentSessionsForLecturer(lecturerId, 5),
  ]);

  return sendSuccess(res, {
    scope: "staff",
    attendance: {
      formatted: raw.attendance.display,
      numeric: raw.attendance.numeric,
    },
    trendData: raw.trendData,
    sessionsHeldCount: raw.sessionsHeldCount,
    recentSessions: recentSessions.map((s) => ({
      ...s,
      attendance: 0,
      rate: 0,
    })),
  });
});

// GET /api/v1/admin/attendance/trend?range=weekly|monthly|semester
adminAttendanceRouter.get("/trend", async (req, res) => {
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

// GET /api/v1/admin/attendance/courses/summary
adminAttendanceRouter.get("/courses/summary", async (req, res) => {
  const user = req.user!;
  const rows =
    user.roleId === UserRole.ADMIN
      ? (await getCampusAdminData()).courseRows
      : (await getStaffDashboardData(user.lecturerId ?? user.id)).courseRows;

  const byCourse: Record<
    string,
    { sessionsCount: number; attendanceRate: number | null }
  > = {};
  for (const row of rows) {
    byCourse[row.code] = {
      sessionsCount: row.sessionsCount,
      attendanceRate: row.attendanceRate,
    };
  }

  return sendSuccess(res, { byCourse });
});

// GET /api/v1/admin/attendance/courses/:courseId
adminAttendanceRouter.get("/courses/:courseId", async (req, res) => {
  const courseId = requireCanonicalCourseId(req.params.courseId);
  const [overview, sessions, attendance] = await Promise.all([
    getCourseApiOverview(courseId),
    getCourseSessionsDesc(courseId),
    getCourseAttendanceWithStudents(courseId),
  ]);

  return sendSuccess(res, {
    overview,
    sessions,
    attendance,
  });
});

// POST /api/v1/attendance/mark
attendanceRouter.post("/mark", requireStudent, async (req, res) => {
  const user = req.user!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!body.uuid || !body.sessionId) {
    throw new BadRequestError("Missing uuid or sessionId");
  }
  requireString(body, "uuid", "Missing uuid or sessionId");
  const sessionId = requirePositiveInt(
    body.sessionId,
    "sessionId",
    "Missing uuid or sessionId"
  );

  const session = await LectureSessions.getById(sessionId);
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (isSessionClosed(session)) {
    throw new BadRequestError("Attendance window is closed");
  }

  const student = await Students.getById(user.studentId!);
  if (!student) {
    throw new NotFoundError("Student not found");
  }

  const studentId = student.students.id;
  const existingRecord = await LectureSessions.getRecordByStudentId(
    sessionId,
    studentId
  );
  if (existingRecord) {
    throw new ConflictError("Attendance already marked");
  }

  await LectureSessions.markRecord(
    sessionId,
    studentId,
    AttendanceStatus.PRESENT
  );

  return sendSuccess(res, { marked: true });
});

// POST /api/v1/attendance/rooms
attendanceRouter.post("/rooms", requireAuth, async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = requirePositiveInt(
    body.sessionId,
    "sessionId",
    "Missing sessionId"
  );
  const rooms = await LectureSessions.getAttendanceRooms(sessionId);
  return sendSuccess(
    res,
    rooms.map((room) => room.deviceUUID)
  );
});

// GET /api/v1/attendance/summary?sessionId=...
attendanceRouter.get("/summary", requireAuth, async (req, res) => {
  const rawSessionId = req.query.sessionId;
  if (!rawSessionId) {
    throw new BadRequestError("Missing sessionId");
  }
  const sessionId = requirePositiveInt(rawSessionId, "sessionId");

  const [row] = await db
    .select({
      room: attendanceRooms,
      session: lectureSessions,
      course: courses,
    })
    .from(attendanceRooms)
    .leftJoin(
      lectureSessions,
      eq(lectureSessions.id, attendanceRooms.sessionId)
    )
    .leftJoin(courses, eq(courses.code, lectureSessions.courseCode))
    .where(eq(attendanceRooms.sessionId, sessionId))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Room not found");
  }

  const { room, session, course } = row;
  if (!room.sessionId) {
    throw new NotFoundError("Room is not associated with a session");
  }
  if (!session) {
    throw new NotFoundError("Session not found");
  }
  if (!session.courseCode) {
    throw new NotFoundError("Session is not associated with a course");
  }
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const closed = isSessionClosed(session);
  return sendSuccess(res, {
    room: {
      id: room.id,
      name: course.name,
      status: closed ? "closed" : "open",
    },
    session: {
      id: session.id,
      name: course.name,
      time: session.startedAt,
      status: closed ? "closed" : "ongoing",
    },
  });
});

// POST /api/v1/admin/lectureSessions
adminLectureSessionsRouter.post("/", async (req, res) => {
  const user = req.user!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const courseId = requireCanonicalCourseId(
    requireString(body, "courseId", "Missing courseId")
  );
  const duration = optionalNumber(body, "duration");

  const course = await Courses.getByCode(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const devices = await AuthorizedDevices.getByUserId(user.id);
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
      userId: user.id,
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

  return sendSuccess(
    res,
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

// POST /api/v1/admin/lectureSessions/:sessionId/close
adminLectureSessionsRouter.post(
  "/:sessionId/close",
  async (req, res) => {
    const user = req.user!;
    const sessionId = requirePositiveInt(req.params.sessionId, "sessionId");

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    const isAdmin = user.roleId === UserRole.ADMIN;
    if (!isAdmin) {
      if (user.roleId !== UserRole.LECTURER || !session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        session.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError(
          "You are not assigned to manage sessions for this course"
        );
      }
    }

    const alreadyClosed =
      (session.status ?? "").trim().toLowerCase() === "closed" &&
      session.endedAt != null;

    if (alreadyClosed) {
      return sendSuccess(res, {
        sessionId: session.id,
        status: session.status,
        endedAt: session.endedAt,
        alreadyClosed: true,
      });
    }

    const closedAt = session.endedAt ?? new Date();
    const updated = await LectureSessions.update(session.id, {
      status: "closed",
      endedAt: closedAt,
    });

    await Promise.all([
      Activities.create({
        userId: user.id,
        courseCode: session.courseCode,
        category: "Course Management",
        action: "Closed lecture session",
        affectedItem: session.courseCode ?? String(session.id),
        details: `Session ${session.id} closed for course ${session.courseCode ?? "unknown"}`,
      }),
      recordAuditLog(req, user, {
        action: "session.closed",
        entityType: "session",
        entityId: session.id,
        metadata: {
          courseCode: session.courseCode,
          closedAt: closedAt.toISOString(),
        },
      }),
    ]);

    return sendSuccess(res, {
      sessionId: updated.id,
      status: updated.status,
      endedAt: updated.endedAt,
      alreadyClosed: false,
    });
  }
);
