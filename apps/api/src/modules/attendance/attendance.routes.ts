import crypto from "node:crypto";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { eq } from "drizzle-orm";
import {
  Activities,
  AttendanceExcuses,
  AttendanceRecords,
  AttendanceRooms,
  CourseAttendanceSettings,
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
  computeWeightedAttendanceRate,
  countStatuses,
  type CheckInMethod,
  type SessionType,
} from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { verifyBeaconToken } from "@/lib/beaconCrypto";
import {
  DEFAULT_QR_ROTATION_SECONDS,
  generateQrSecret,
  generateSessionQrPayload,
  verifySessionQrProof,
} from "@/lib/qrCrypto";
import { fileStorage } from "@/lib/storage";
import { sendSuccess } from "@/lib/response";
import { courseIdParamsSchema, sessionIdParamsSchema } from "@/lib/schemas";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  getSessionExpiry,
  isActiveDevice,
  isSessionClosed,
  isSessionOpen,
  normalizeSessionStatus,
} from "@/utils/sessions";
import {
  requireAuth,
  requireStudent,
} from "@/middleware/auth";
import { getValidated, validate } from "@/middleware/validate";
import {
  attendanceRoomsSchema,
  attendanceSummarySchema,
  attendanceTrendQuerySchema,
  createLectureSessionSchema,
  excuseIdParamsSchema,
  extendLectureSessionSchema,
  listAdminExcusesQuerySchema,
  markAttendanceSchema,
  reopenLectureSessionSchema,
  reviewExcuseSchema,
  updateCourseAttendanceSettingsSchema,
} from "./attendance.schemas";

const EXCUSE_ALLOWED_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const EXCUSE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const excuseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: EXCUSE_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (EXCUSE_ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new BadRequestError(
          "Unsupported attachment type. Allowed: PDF, PNG, JPEG, WEBP."
        )
      );
    }
  },
});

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
    enrolledCodes.length > 0
      ? (await getLectureSessions(enrolledCodes)).map((s) =>
          normalizeSessionStatus(s)
        )
      : [];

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
      enrolledCodes.length > 0
        ? (await getLectureSessions(enrolledCodes)).map((s) =>
            normalizeSessionStatus(s)
          )
        : [];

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
  validate(courseIdParamsSchema),
  async (req, res) => {
    const {
      params: { courseId },
    } = getValidated(req, courseIdParamsSchema);
    const [overview, rawSessions, attendance] = await Promise.all([
      getCourseApiOverview(courseId),
      getCourseSessionsDesc(courseId),
      getCourseAttendanceWithStudents(courseId),
    ]);

    return sendSuccess(res, {
      overview,
      sessions: rawSessions.map((s) => normalizeSessionStatus(s)),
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
adminAttendanceRouter.get(
  "/trend",
  validate(attendanceTrendQuerySchema),
  async (req, res) => {
    const {
      query: { range },
    } = getValidated(req, attendanceTrendQuerySchema);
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
adminAttendanceRouter.get(
  "/courses/:courseId",
  validate(courseIdParamsSchema),
  async (req, res) => {
    const {
      params: { courseId },
    } = getValidated(req, courseIdParamsSchema);
  const [overview, rawSessions, attendance] = await Promise.all([
    getCourseApiOverview(courseId),
    getCourseSessionsDesc(courseId),
    getCourseAttendanceWithStudents(courseId),
  ]);

  return sendSuccess(res, {
    overview,
    sessions: rawSessions.map((s) => normalizeSessionStatus(s)),
    attendance,
  });
});

// GET /api/v1/admin/attendance/courses/:courseId/settings
adminAttendanceRouter.get(
  "/courses/:courseId/settings",
  validate(courseIdParamsSchema),
  async (req, res) => {
    const {
      params: { courseId },
    } = getValidated(req, courseIdParamsSchema);
    const settings = await CourseAttendanceSettings.getByCourseCode(courseId);
    return sendSuccess(res, settings);
  }
);

// PUT /api/v1/admin/attendance/courses/:courseId/settings
adminAttendanceRouter.put(
  "/courses/:courseId/settings",
  validate(updateCourseAttendanceSettingsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { courseId },
      body,
    } = getValidated(req, updateCourseAttendanceSettingsSchema);

    const course = await Courses.getByCode(courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        course.code
      );
      if (!isAssigned) {
        throw new ForbiddenError(
          "You are not assigned to configure attendance settings for this course"
        );
      }
    }

    const updated = await CourseAttendanceSettings.upsert(course.code, body);
    await recordAuditLog(req, user, {
      action: "attendance.settings.updated",
      entityType: "course",
      entityId: course.code,
      metadata: body as Record<string, unknown>,
    });

    return sendSuccess(res, updated);
  }
);

// POST /api/v1/attendance/mark
attendanceRouter.post(
  "/mark",
  requireStudent,
  validate(markAttendanceSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      body: { sessionId, beaconToken, beaconUuid, qrToken },
    } = getValidated(req, markAttendanceSchema);

  const session = await LectureSessions.getById(sessionId);
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (isSessionClosed(session)) {
    throw new BadRequestError("Attendance window is closed");
  }

  const checkInMethod = (session.checkInMethod || "ble") as CheckInMethod;
  if (checkInMethod === "manual") {
    throw new ForbiddenError(
      "This session uses manual roll call. Ask your lecturer to mark your attendance."
    );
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
  if (
    existingRecord &&
    existingRecord.record !== AttendanceStatus.ABSENT
  ) {
    throw new ConflictError("Attendance already marked");
  }

  if (checkInMethod === "ble") {
    // Verify BLE beacon HMAC token when the session's beacon has a persisted secretKey
    const rooms = await LectureSessions.getAttendanceRooms(sessionId);

    if (rooms.length > 0) {
      const roomDevices = await Promise.all(
        rooms.map((r) => AuthorizedDevices.getByUuid(r.deviceUUID))
      );
      const securedDevices = roomDevices.filter(
        (d): d is NonNullable<typeof d> & { secretKey: string } =>
          Boolean(d?.secretKey)
      );

      if (securedDevices.length > 0) {
        if (!beaconToken) {
          throw new BadRequestError("Missing BLE beacon verification token");
        }
        const matched = securedDevices.some((device) => {
          if (
            beaconUuid &&
            device.uuid.toLowerCase() !== beaconUuid.toLowerCase()
          ) {
            return false;
          }
          return verifyBeaconToken(beaconToken, device.secretKey, device.uuid)
            .valid;
        });
        if (!matched) {
          throw new ForbiddenError(
            "Invalid or expired BLE beacon verification token"
          );
        }
      }
    }
  } else if (checkInMethod === "qr") {
    if (!session.qrSecret) {
      throw new BadRequestError("QR check-in is not configured for this session");
    }
    const verification = verifySessionQrProof(
      session.id,
      session.qrSecret,
      { qrToken },
      session.qrRotationSeconds ?? DEFAULT_QR_ROTATION_SECONDS
    );
    if (!verification.valid) {
      throw new ForbiddenError(
        verification.reason || "Invalid or expired QR code"
      );
    }
  }

  // Determine PRESENT vs LATE based on lateAfterMinutes
  const startedAtMs = new Date(session.startedAt).getTime();
  const lateAfterMinutes = session.lateAfterMinutes;
  const isLate =
    typeof lateAfterMinutes === "number" &&
    lateAfterMinutes > 0 &&
    Date.now() > startedAtMs + lateAfterMinutes * 60_000;

  const targetStatus = isLate
    ? AttendanceStatus.LATE
    : AttendanceStatus.PRESENT;

  await LectureSessions.markRecord(sessionId, studentId, targetStatus, {
    checkInMethod,
  });

  return sendSuccess(res, {
    marked: true,
    status: targetStatus,
    checkInMethod,
  });
});

// POST /api/v1/attendance/rooms
attendanceRouter.post(
  "/rooms",
  requireAuth,
  validate(attendanceRoomsSchema),
  async (req, res) => {
    const {
      body: { sessionId },
    } = getValidated(req, attendanceRoomsSchema);
    const rooms = await LectureSessions.getAttendanceRooms(sessionId);
    return sendSuccess(
      res,
      rooms.map((room) => room.deviceUUID)
    );
  }
);

// GET /api/v1/attendance/summary?sessionId=...
attendanceRouter.get(
  "/summary",
  requireAuth,
  validate(attendanceSummarySchema),
  async (req, res) => {
    const {
      query: { sessionId },
    } = getValidated(req, attendanceSummarySchema);

  const [row] = await db
    .select({
      session: lectureSessions,
      course: courses,
      room: attendanceRooms,
    })
    .from(lectureSessions)
    .leftJoin(courses, eq(courses.code, lectureSessions.courseCode))
    .leftJoin(
      attendanceRooms,
      eq(attendanceRooms.sessionId, lectureSessions.id)
    )
    .where(eq(lectureSessions.id, sessionId))
    .limit(1);

  if (!row || !row.session) {
    throw new NotFoundError("Session not found");
  }

  const { room, session, course } = row;
  if (!session.courseCode) {
    throw new NotFoundError("Session is not associated with a course");
  }
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const closed = isSessionClosed(session);
  const checkInMethod = (session.checkInMethod || "ble") as CheckInMethod;
  const sessionType = (session.sessionType || "lecture") as SessionType;

  return sendSuccess(res, {
    room: {
      id: room?.id ?? session.id,
      name: course.name,
      status: closed ? "closed" : "open",
    },
    session: {
      id: session.id,
      name: course.name,
      time: session.startedAt,
      status: closed ? "closed" : "ongoing",
      checkInMethod,
      lateAfterMinutes: session.lateAfterMinutes ?? null,
      duration: session.duration,
      expiresAt: getSessionExpiry(session),
      title: session.title ?? null,
      location: session.location ?? null,
      sessionType,
    },
  });
});

// POST /api/v1/admin/lectureSessions
adminLectureSessionsRouter.post(
  "/",
  validate(createLectureSessionSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      body: {
        courseId,
        duration,
        checkInMethod: requestedMethod,
        lateAfterMinutes: requestedLateAfter,
        qrRotationSeconds: requestedQrRotation,
        title,
        location,
        sessionType,
      },
    } = getValidated(req, createLectureSessionSchema);

  const course = await Courses.getByCode(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const policy = await CourseAttendanceSettings.getByCourseCode(course.code);
  const checkInMethod: CheckInMethod =
    requestedMethod ?? policy.defaultCheckInMethod ?? "ble";

  let activeDevices: Awaited<ReturnType<typeof AuthorizedDevices.getByUserId>> = [];
  if (checkInMethod === "ble") {
    const devices = await AuthorizedDevices.getByUserId(user.id);
    activeDevices = devices.filter(isActiveDevice);
    if (activeDevices.length === 0) {
      throw new BadRequestError(
        "An active authorized device is required before opening a BLE attendance window."
      );
    }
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
      : policy.defaultDuration || DEFAULT_SESSION_DURATION_MINUTES;

  const lateAfterMinutes =
    requestedLateAfter !== undefined
      ? requestedLateAfter
      : policy.defaultLateAfterMinutes;

  const qrRotationSeconds =
    requestedQrRotation ?? DEFAULT_QR_ROTATION_SECONDS;
  const qrSecret = checkInMethod === "qr" ? generateQrSecret() : null;

  const newSession = await LectureSessions.create({
    courseCode: course.code,
    duration: sessionDuration,
    status: "open",
    startedAt: new Date(),
    checkInMethod,
    qrSecret,
    qrRotationSeconds,
    lateAfterMinutes: lateAfterMinutes ?? null,
    title: title ?? null,
    location: location ?? null,
    sessionType: sessionType ?? "lecture",
  });

  await Promise.all([
    Activities.create({
      userId: user.id,
      courseCode: courseId,
      category: "Course Management",
      action: "Created new lecture session",
      affectedItem: courseId,
      details: `Session ${newSession.id} (${checkInMethod.toUpperCase()}) opened for course ${courseId}`,
    }),
    recordAuditLog(req, user, {
      action: "session.opened",
      entityType: "session",
      entityId: newSession.id,
      metadata: {
        courseCode: courseId,
        duration: sessionDuration,
        checkInMethod,
        lateAfterMinutes: lateAfterMinutes ?? null,
        sessionType: newSession.sessionType,
      },
    }),
  ]);

  const enrollments = await getCourseEnrollmentIds(courseId);
  const attendRecords = enrollments.map((enrollment) => ({
    sessionId: newSession.id,
    studentId: enrollment.studentId,
    record: AttendanceStatus.ABSENT,
  }));

  if (attendRecords.length > 0) {
    await AttendanceRecords.create(attendRecords);
  }

  if (checkInMethod === "ble" && activeDevices.length > 0) {
    const attendRooms = activeDevices.map((device) => ({
      sessionId: newSession.id,
      deviceUUID: device.uuid,
    }));
    await AttendanceRooms.create(attendRooms);
  }

  return sendSuccess(
    res,
    {
      sessionId: newSession.id,
      sessionStartedAt: newSession.startedAt,
      courseCode: newSession.courseCode,
      status: newSession.status,
      duration: newSession.duration,
      expiresAt: getSessionExpiry(newSession),
      checkInMethod,
      lateAfterMinutes: newSession.lateAfterMinutes ?? null,
      qrRotationSeconds: newSession.qrRotationSeconds,
      title: newSession.title ?? null,
      location: newSession.location ?? null,
      sessionType: (newSession.sessionType || "lecture") as SessionType,
    },
    { status: 201 }
  );
});

// GET /api/v1/admin/lectureSessions/:sessionId/qr
adminLectureSessionsRouter.get(
  "/:sessionId/qr",
  validate(sessionIdParamsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { sessionId },
    } = getValidated(req, sessionIdParamsSchema);

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      if (user.roleId !== UserRole.LECTURER || !session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        session.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    if (session.checkInMethod !== "qr" || !session.qrSecret) {
      throw new BadRequestError("This session is not configured for QR check-in");
    }

    if (isSessionClosed(session)) {
      throw new BadRequestError("Session is closed");
    }

    const payload = generateSessionQrPayload(
      session.id,
      session.qrSecret,
      session.qrRotationSeconds ?? DEFAULT_QR_ROTATION_SECONDS
    );

    return sendSuccess(res, payload);
  }
);

// POST /api/v1/admin/lectureSessions/:sessionId/extend
adminLectureSessionsRouter.post(
  "/:sessionId/extend",
  validate(extendLectureSessionSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { sessionId },
      body: { additionalMinutes, reopen },
    } = getValidated(req, extendLectureSessionSchema);

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      if (user.roleId !== UserRole.LECTURER || !session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        session.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to manage this session");
      }
    }

    const nowMs = Date.now();
    const startedMs = new Date(session.startedAt).getTime();
    const currentExpiryMs = startedMs + session.duration * 60_000;
    const baseMs = reopen && currentExpiryMs < nowMs ? nowMs : currentExpiryMs;
    const nextDuration = Math.max(
      session.duration + additionalMinutes,
      Math.ceil((baseMs + additionalMinutes * 60_000 - startedMs) / 60_000)
    );

    const updated = await LectureSessions.update(session.id, {
      duration: nextDuration,
      status: reopen ? "open" : session.status,
      endedAt: reopen ? null : session.endedAt,
    });

    await recordAuditLog(req, user, {
      action: "session.extended",
      entityType: "session",
      entityId: session.id,
      metadata: {
        courseCode: session.courseCode,
        additionalMinutes,
        reopen,
        newDuration: nextDuration,
      },
    });

    return sendSuccess(res, {
      sessionId: updated.id,
      duration: updated.duration,
      status: updated.status,
      endedAt: updated.endedAt,
      expiresAt: getSessionExpiry(updated),
    });
  }
);

// POST /api/v1/admin/lectureSessions/:sessionId/reopen
adminLectureSessionsRouter.post(
  "/:sessionId/reopen",
  validate(reopenLectureSessionSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { sessionId },
      body: { duration },
    } = getValidated(req, reopenLectureSessionSchema);

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      if (user.roleId !== UserRole.LECTURER || !session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        session.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to manage this session");
      }
    }

    const startedMs = new Date(session.startedAt).getTime();
    const elapsedMinutes = Math.max(
      0,
      Math.ceil((Date.now() - startedMs) / 60_000)
    );
    const nextDuration = elapsedMinutes + duration;

    const updated = await LectureSessions.update(session.id, {
      duration: nextDuration,
      status: "open",
      endedAt: null,
    });

    await recordAuditLog(req, user, {
      action: "session.reopened",
      entityType: "session",
      entityId: session.id,
      metadata: {
        courseCode: session.courseCode,
        addedMinutes: duration,
        newDuration: nextDuration,
      },
    });

    return sendSuccess(res, {
      sessionId: updated.id,
      duration: updated.duration,
      status: updated.status,
      endedAt: updated.endedAt,
      expiresAt: getSessionExpiry(updated),
    });
  }
);

// GET /api/v1/admin/lectureSessions/:sessionId
adminLectureSessionsRouter.get(
  "/:sessionId",
  validate(sessionIdParamsSchema),
  async (req, res) => {
    const {
      params: { sessionId },
    } = getValidated(req, sessionIdParamsSchema);
  const session = await LectureSessions.getById(sessionId);
  if (!session || !session.courseCode) {
    throw new NotFoundError("Lecture session not found");
  }

  const [course, attendanceRows, policy] = await Promise.all([
    Courses.getById(session.courseCode),
    getCourseAttendanceWithStudents(session.courseCode, session.id),
    CourseAttendanceSettings.getByCourseCode(session.courseCode),
  ]);

  const studentRows = attendanceRows.map((row) => ({
    recordId: row.recordId,
    studentId: row.studentId ?? 0,
    username: row.username || row.matricNo,
    matricNo: row.matricNo,
    record: row.record ?? 0,
    attended:
      row.record === AttendanceStatus.PRESENT ||
      row.record === AttendanceStatus.LATE,
    checkInMethod: row.checkInMethod ?? null,
    remarks: row.remarks ?? null,
    recordedAt: row.recordedAt,
  }));

  const counts = countStatuses(attendanceRows.map((r) => r.record));
  const totalStudents = studentRows.length;
  const attendees = counts.present + counts.late;
  const rate = computeWeightedAttendanceRate(counts, policy) ?? 0;

  const normalizedSession = normalizeSessionStatus(session);

  return sendSuccess(res, {
    session: {
      id: normalizedSession.id,
      courseCode: normalizedSession.courseCode,
      courseName: course?.name ?? normalizedSession.courseCode,
      startedAt: normalizedSession.startedAt,
      endedAt: normalizedSession.endedAt,
      duration: normalizedSession.duration,
      status: normalizedSession.status,
      checkInMethod: (normalizedSession.checkInMethod || "ble") as CheckInMethod,
      lateAfterMinutes: normalizedSession.lateAfterMinutes ?? null,
      qrRotationSeconds: normalizedSession.qrRotationSeconds,
      title: normalizedSession.title ?? null,
      location: normalizedSession.location ?? null,
      sessionType: (normalizedSession.sessionType || "lecture") as SessionType,
    },
    summary: {
      attendees,
      present: counts.present,
      late: counts.late,
      excused: counts.excused,
      absent: counts.absent,
      totalStudents,
      rate,
    },
    policy,
    students: studentRows,
  });
});

// POST /api/v1/admin/lectureSessions/:sessionId/close
adminLectureSessionsRouter.post(
  "/:sessionId/close",
  validate(sessionIdParamsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { sessionId },
    } = getValidated(req, sessionIdParamsSchema);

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

// --- Excuse Requests (Student & Admin/Lecturer) ---

// POST /api/v1/attendance/excuses (multipart/form-data: sessionId, reason, optional attachment)
attendanceRouter.post(
  "/excuses",
  requireStudent,
  excuseUpload.single("attachment"),
  async (req, res) => {
    const user = req.user!;
    const studentId = user.studentId!;
    const sessionId = Number.parseInt(String(req.body?.sessionId ?? ""), 10);
    const reason = String(req.body?.reason ?? "").trim();

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new BadRequestError("Missing or invalid sessionId");
    }
    if (!reason || reason.length < 3 || reason.length > 2000) {
      throw new BadRequestError(
        "Reason must be between 3 and 2000 characters"
      );
    }

    const session = await LectureSessions.getById(sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    const existing = await AttendanceExcuses.getByStudentAndSession(
      studentId,
      sessionId
    );
    if (existing && existing.status === "pending") {
      throw new ConflictError(
        "You already have a pending excuse request for this session."
      );
    }

    let attachmentKey: string | null = null;
    let attachmentName: string | null = null;
    let attachmentMime: string | null = null;
    let attachmentSize: number | null = null;

    if (req.file) {
      const safeExt = path
        .extname(req.file.originalname || "")
        .replace(/[^a-zA-Z0-9.]/g, "")
        .slice(0, 10);
      const key = `excuses/${sessionId}/${studentId}-${crypto.randomUUID()}${safeExt}`;
      const stored = await fileStorage.put(key, req.file.buffer, {
        contentType: req.file.mimetype,
        originalName: req.file.originalname,
      });
      attachmentKey = stored.key;
      attachmentName = req.file.originalname.slice(0, 250);
      attachmentMime = req.file.mimetype;
      attachmentSize = stored.size;
    }

    const created = await AttendanceExcuses.create({
      studentId,
      sessionId,
      reason,
      attachmentKey,
      attachmentName,
      attachmentMime,
      attachmentSize,
      status: "pending",
    });

    return sendSuccess(
      res,
      {
        id: created.id,
        sessionId: created.sessionId,
        status: created.status,
        hasAttachment: Boolean(created.attachmentKey),
        attachmentName: created.attachmentName,
        createdAt: created.createdAt,
      },
      { status: 201 }
    );
  }
);

// GET /api/v1/attendance/excuses/mine
attendanceRouter.get("/excuses/mine", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const rows = await AttendanceExcuses.listForStudent(studentId);
  return sendSuccess(
    res,
    rows.map((r) => ({
      ...r,
      hasAttachment: Boolean(r.hasAttachment),
    }))
  );
});

// GET /api/v1/attendance/excuses/:excuseId/attachment
attendanceRouter.get(
  "/excuses/:excuseId/attachment",
  requireAuth,
  validate(excuseIdParamsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { excuseId },
    } = getValidated(req, excuseIdParamsSchema);

    const excuse = await AttendanceExcuses.getById(excuseId);
    if (!excuse || !excuse.attachmentKey) {
      throw new NotFoundError("Attachment not found");
    }

    const isOwnerStudent =
      user.roleId === UserRole.STUDENT && user.studentId === excuse.studentId;
    const isAdmin = user.roleId === UserRole.ADMIN;
    let isAssignedLecturer = false;

    if (!isOwnerStudent && !isAdmin && user.roleId === UserRole.LECTURER) {
      const session = await LectureSessions.getById(excuse.sessionId);
      if (session?.courseCode) {
        isAssignedLecturer = await Lecturers.isAssignedCourse(
          user.lecturerId ?? user.id,
          session.courseCode
        );
      }
    }

    if (!isOwnerStudent && !isAdmin && !isAssignedLecturer) {
      throw new ForbiddenError("You do not have access to this attachment");
    }

    const { stream, size } = await fileStorage.getStream(excuse.attachmentKey);
    res.setHeader(
      "Content-Type",
      excuse.attachmentMime || "application/octet-stream"
    );
    if (size !== undefined) {
      res.setHeader("Content-Length", String(size));
    }
    const safeFilename = (excuse.attachmentName || "attachment").replace(
      /["\r\n]/g,
      "_"
    );
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${safeFilename}"`
    );
    stream.pipe(res);
  }
);

// GET /api/v1/admin/attendance/excuses?courseCode=...&status=...
adminAttendanceRouter.get(
  "/excuses",
  validate(listAdminExcusesQuerySchema),
  async (req, res) => {
    const user = req.user!;
    const {
      query: { courseCode, status },
    } = getValidated(req, listAdminExcusesQuerySchema);

    let courseCodes: string[] | undefined;
    if (user.roleId !== UserRole.ADMIN) {
      const assigned = await Lecturers.getCourses(
        user.lecturerId ?? user.id
      );
      const assignedCodes = assigned.map((c) => c.courses.code);
      courseCodes = assignedCodes;
      if (courseCode && !assignedCodes.includes(courseCode)) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    const rows = await AttendanceExcuses.listForAdmin({
      courseCode,
      courseCodes,
      status,
    });

    return sendSuccess(
      res,
      rows.map((r) => ({
        id: r.id,
        studentId: r.studentId,
        studentName: r.studentName,
        matricNo: r.matricNo,
        sessionId: r.sessionId,
        courseCode: r.courseCode,
        courseName: r.courseName,
        sessionStartedAt: r.sessionStartedAt,
        reason: r.reason,
        attachmentName: r.attachmentName,
        attachmentMime: r.attachmentMime,
        attachmentSize: r.attachmentSize,
        hasAttachment: Boolean(r.attachmentKey),
        status: r.status,
        reviewNote: r.reviewNote,
        reviewedAt: r.reviewedAt,
        createdAt: r.createdAt,
      }))
    );
  }
);

// PATCH /api/v1/admin/attendance/excuses/:excuseId
adminAttendanceRouter.patch(
  "/excuses/:excuseId",
  validate(reviewExcuseSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { excuseId },
      body: { status, reviewNote },
    } = getValidated(req, reviewExcuseSchema);

    const excuse = await AttendanceExcuses.getById(excuseId);
    if (!excuse) {
      throw new NotFoundError("Excuse request not found");
    }

    const session = await LectureSessions.getById(excuse.sessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      if (!session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        session.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError(
          "You are not assigned to review excuses for this course"
        );
      }
    }

    const updated = await AttendanceExcuses.update(excuse.id, {
      status,
      reviewedBy: user.id,
      reviewedAt: new Date(),
      reviewNote: reviewNote ?? null,
    });

    if (status === "approved") {
      await LectureSessions.markRecord(
        excuse.sessionId,
        excuse.studentId,
        AttendanceStatus.EXCUSED,
        {
          checkInMethod: "manual",
          remarks: reviewNote
            ? `Excused (Approved): ${reviewNote}`
            : `Excused (Approved): ${excuse.reason.slice(0, 120)}`,
          updatedBy: user.id,
        }
      );
    }

    await recordAuditLog(req, user, {
      action: `excuse.${status}`,
      entityType: "attendance",
      entityId: excuse.id,
      metadata: {
        sessionId: excuse.sessionId,
        studentId: excuse.studentId,
        courseCode: session.courseCode,
        reviewNote: reviewNote ?? null,
      },
    });

    return sendSuccess(res, updated);
  }
);
