import { Router } from "express";
import {
  CourseSchedules,
  Courses,
  LectureSessions,
  Lecturers,
  Students,
  getAdminScheduleApiRows,
  getLectureSessions,
} from "@attendiq/db";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UserRole,
} from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";
import { spawnSessionFromSchedule } from "@/lib/sessionScheduler";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  normalizeSessionStatus,
} from "@/utils/sessions";
import { requireStudent } from "@/middleware/auth";
import { getValidated, validate } from "@/middleware/validate";
import {
  createRecurringScheduleSchema,
  createScheduleSchema,
  deleteScheduleSchema,
  listRecurringSchedulesQuerySchema,
  recurringScheduleIdParamsSchema,
  updateRecurringScheduleSchema,
  updateScheduleSchema,
} from "./schedule.schemas";

export const scheduleRouter = Router();
export const adminScheduleRouter = Router();

// GET /api/v1/schedule/summary (student self-fetching widget endpoint)
scheduleRouter.get("/summary", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const enrolledCourses = await Students.getEnrolledCourses(studentId);
  const codes = enrolledCourses.map((c) => c.code);
  const sessions =
    codes.length > 0
      ? (await getLectureSessions(codes)).map((s) => normalizeSessionStatus(s))
      : [];
  const courseNameByCode = Object.fromEntries(
    enrolledCourses.map((c) => [c.code, c.name])
  );
  return sendSuccess(res, { sessions, courseNameByCode });
});

// GET /api/v1/schedule (student schedule)
scheduleRouter.get("/", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const enrolledCourses = await Students.getEnrolledCourses(studentId);
  const codes = enrolledCourses.map((c) => c.code);
  const sessions = (await getLectureSessions(codes)).map((s) =>
    normalizeSessionStatus(s)
  );

  return sendSuccess(res, {
    enrolledCourses,
    sessions,
  });
});

function deriveScheduleStatus(
  startedAt: Date | null,
  endedAt: Date | null,
  duration: number | null,
  explicitStatus?: string | null
): "live" | "scheduled" | "completed" {
  const norm = (explicitStatus ?? "").trim().toLowerCase();
  if (norm === "completed" || norm === "ended" || norm === "closed") {
    return "completed";
  }
  if (norm === "scheduled" || norm === "upcoming") {
    return "scheduled";
  }
  const isExplicitLive =
    norm === "live" ||
    norm === "open" ||
    norm === "active" ||
    norm === "ongoing";

  const nowMs = Date.now();
  if (endedAt && endedAt.getTime() <= nowMs) {
    return "completed";
  }
  if (!startedAt) return isExplicitLive ? "live" : "scheduled";
  const startMs = startedAt.getTime();
  const durationMinutes =
    duration && duration > 0 ? duration : DEFAULT_SESSION_DURATION_MINUTES;
  const expiryMs = startMs + durationMinutes * 60_000;
  if (nowMs >= expiryMs) return "completed";
  if (nowMs < startMs) return isExplicitLive ? "live" : "scheduled";
  return "live";
}

// GET /api/v1/admin/schedule
adminScheduleRouter.get("/", async (_req, res) => {
  const schedule = await getAdminScheduleApiRows();

  const formatted = schedule.map((event) => ({
    id: event.id,
    title: event.title || event.courseCode || `Session #${event.id}`,
    courseCode: event.courseCode || "",
    location: event.location || event.courseName || "",
    date: event.date?.toISOString().split("T")[0] ?? "",
    type: deriveScheduleStatus(
      event.startTime,
      event.endTime,
      event.duration,
      event.status
    ),
    startTime: event.startTime?.toISOString().split("T")[1]?.slice(0, 5) ?? "",
    endTime: event.endTime?.toISOString().split("T")[1]?.slice(0, 5) ?? "",
  }));

  return sendSuccess(res, formatted);
});

adminScheduleRouter.post(
  "/",
  validate(createScheduleSchema),
  async (req, res) => {
    const {
      body: { courseId, sessionDatetime, duration, status },
    } = getValidated(req, createScheduleSchema);

    const newSession = await LectureSessions.create({
      courseCode: courseId,
      startedAt: new Date(sessionDatetime),
      duration,
      status,
    });

    return sendSuccess(res, newSession, { status: 201 });
  }
);

adminScheduleRouter.put(
  "/",
  validate(updateScheduleSchema),
  async (req, res) => {
    const {
      body: { sessionId, sessionDatetime, duration },
    } = getValidated(req, updateScheduleSchema);

    const updatedSession = await LectureSessions.update(sessionId, {
      startedAt: sessionDatetime ? new Date(sessionDatetime) : undefined,
      duration,
    });

    return sendSuccess(res, updatedSession);
  }
);

adminScheduleRouter.delete(
  "/",
  validate(deleteScheduleSchema),
  async (req, res) => {
    const {
      body: { sessionId },
    } = getValidated(req, deleteScheduleSchema);
    await LectureSessions.delete(sessionId);
    return sendSuccess(res, { deleted: true });
  }
);

// --- Recurring Course Schedules ---

// GET /api/v1/admin/schedule/recurring?courseCode=...
adminScheduleRouter.get(
  "/recurring",
  validate(listRecurringSchedulesQuerySchema),
  async (req, res) => {
    const user = req.user!;
    const {
      query: { courseCode },
    } = getValidated(req, listRecurringSchedulesQuerySchema);

    if (user.roleId === UserRole.ADMIN) {
      const rows = courseCode
        ? await CourseSchedules.getByCourseCode(courseCode)
        : await CourseSchedules.getAll();
      return sendSuccess(res, rows);
    }

    const assigned = await Lecturers.getCourses(
      user.lecturerId ?? user.id
    );
    const assignedCodes = assigned.map((c) => c.courses.code);
    if (courseCode) {
      if (!assignedCodes.includes(courseCode)) {
        throw new ForbiddenError("You are not assigned to this course");
      }
      const rows = await CourseSchedules.getByCourseCode(courseCode);
      return sendSuccess(res, rows);
    }

    const rows = await CourseSchedules.getByCourseCodes(assignedCodes);
    return sendSuccess(res, rows);
  }
);

// POST /api/v1/admin/schedule/recurring
adminScheduleRouter.post(
  "/recurring",
  validate(createRecurringScheduleSchema),
  async (req, res) => {
    const user = req.user!;
    const { body } = getValidated(req, createRecurringScheduleSchema);

    const course = await Courses.getByCode(body.courseCode);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        course.code
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    const created = await CourseSchedules.create({
      courseCode: course.code,
      dayOfWeek: body.dayOfWeek,
      startTime: body.startTime,
      duration: body.duration,
      lateAfterMinutes: body.lateAfterMinutes ?? null,
      checkInMethod: body.checkInMethod,
      location: body.location ?? null,
      sessionType: body.sessionType,
      title: body.title ?? null,
      autoOpen: body.autoOpen,
      active: body.active,
      createdBy: user.id,
    });

    await recordAuditLog(req, user, {
      action: "schedule.recurring.created",
      entityType: "session",
      entityId: created.id,
      metadata: {
        courseCode: created.courseCode,
        dayOfWeek: created.dayOfWeek,
        startTime: created.startTime,
        checkInMethod: created.checkInMethod,
        autoOpen: created.autoOpen,
      },
    });

    return sendSuccess(res, created, { status: 201 });
  }
);

// PUT /api/v1/admin/schedule/recurring/:scheduleId
adminScheduleRouter.put(
  "/recurring/:scheduleId",
  validate(updateRecurringScheduleSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { scheduleId },
      body,
    } = getValidated(req, updateRecurringScheduleSchema);

    const existing = await CourseSchedules.getById(scheduleId);
    if (!existing) {
      throw new NotFoundError("Recurring schedule not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        existing.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    const updated = await CourseSchedules.update(scheduleId, body);
    return sendSuccess(res, updated);
  }
);

// DELETE /api/v1/admin/schedule/recurring/:scheduleId
adminScheduleRouter.delete(
  "/recurring/:scheduleId",
  validate(recurringScheduleIdParamsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { scheduleId },
    } = getValidated(req, recurringScheduleIdParamsSchema);

    const existing = await CourseSchedules.getById(scheduleId);
    if (!existing) {
      throw new NotFoundError("Recurring schedule not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        existing.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    await CourseSchedules.delete(scheduleId);
    return sendSuccess(res, { deleted: true });
  }
);

// POST /api/v1/admin/schedule/recurring/:scheduleId/start
adminScheduleRouter.post(
  "/recurring/:scheduleId/start",
  validate(recurringScheduleIdParamsSchema),
  async (req, res) => {
    const user = req.user!;
    const {
      params: { scheduleId },
    } = getValidated(req, recurringScheduleIdParamsSchema);

    const schedule = await CourseSchedules.getById(scheduleId);
    if (!schedule) {
      throw new NotFoundError("Recurring schedule not found");
    }

    if (user.roleId !== UserRole.ADMIN) {
      const isAssigned = await Lecturers.isAssignedCourse(
        user.lecturerId ?? user.id,
        schedule.courseCode
      );
      if (!isAssigned) {
        throw new ForbiddenError("You are not assigned to this course");
      }
    }

    const spawned = await spawnSessionFromSchedule(schedule, {
      actorUserId: user.id,
    });
    if (!spawned) {
      if (schedule.checkInMethod === "ble") {
        throw new BadRequestError(
          "Could not start session. Ensure no session is already open and you have an active authorized BLE device."
        );
      }
      throw new ConflictError(
        "An attendance window is already open for this course."
      );
    }

    return sendSuccess(res, spawned, { status: 201 });
  }
);
