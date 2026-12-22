import { Router } from "express";
import {
  LectureSessions,
  Students,
  getAdminScheduleApiRows,
  getLectureSessions,
} from "@attendiq/db";
import {
  BadRequestError,
  optionalNumber,
  optionalString,
  requireCanonicalCourseId,
  requireNumber,
  requireString,
} from "@attendiq/shared";
import { sendSuccess } from "../../core/response";
import { requireStudent } from "../../core/middleware/auth";

export const scheduleRouter = Router();
export const adminScheduleRouter = Router();

// GET /api/v1/schedule/summary (student self-fetching widget endpoint)
scheduleRouter.get("/summary", requireStudent, async (req, res) => {
  const studentId = req.user!.studentId!;
  const enrolledCourses = await Students.getEnrolledCourses(studentId);
  const codes = enrolledCourses.map((c) => c.code);
  const sessions = codes.length > 0 ? await getLectureSessions(codes) : [];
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
  const sessions = await getLectureSessions(codes);

  return sendSuccess(res, {
    enrolledCourses,
    sessions,
  });
});

// GET /api/v1/admin/schedule
adminScheduleRouter.get("/", async (_req, res) => {
  const schedule = await getAdminScheduleApiRows();

  const formatted = schedule.map((event) => ({
    ...event,
    date: event.date?.toISOString().split("T")[0],
    startTime: event.startTime?.toISOString().split("T")[1]?.slice(0, 5),
    endTime: event.endTime?.toISOString().split("T")[1]?.slice(0, 5),
    location: event.location || "",
  }));

  return sendSuccess(res, formatted);
});

adminScheduleRouter.post("/", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!body.courseId || !body.sessionDatetime || !body.duration) {
    throw new BadRequestError("Missing required fields");
  }

  const courseId = requireCanonicalCourseId(
    requireString(body, "courseId", "Missing required fields")
  );
  const sessionDatetime = requireString(
    body,
    "sessionDatetime",
    "Missing required fields"
  );
  const duration = requireNumber(body, "duration", "Missing required fields");
  const status = optionalString(body, "status") ?? "scheduled";

  const newSession = await LectureSessions.create({
    courseCode: courseId,
    startedAt: new Date(sessionDatetime),
    duration,
    status,
  });

  return sendSuccess(res, newSession, { status: 201 });
});

adminScheduleRouter.put("/", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = requireNumber(body, "sessionId", "Missing sessionId");
  const sessionDatetime = optionalString(body, "sessionDatetime");
  const duration = optionalNumber(body, "duration");

  const updatedSession = await LectureSessions.update(sessionId, {
    startedAt: sessionDatetime ? new Date(sessionDatetime) : undefined,
    duration,
  });

  return sendSuccess(res, updatedSession);
});

adminScheduleRouter.delete("/", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionId = requireNumber(body, "sessionId", "Missing sessionId");
  await LectureSessions.delete(sessionId);
  return sendSuccess(res, { deleted: true });
});
