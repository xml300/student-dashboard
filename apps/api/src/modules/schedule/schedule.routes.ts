import { Router } from "express";
import {
  LectureSessions,
  Students,
  getAdminScheduleApiRows,
  getLectureSessions,
} from "@attendiq/db";
import { sendSuccess } from "@/lib/response";
import { requireStudent } from "@/middleware/auth";
import { getValidated, validate } from "@/middleware/validate";
import {
  createScheduleSchema,
  deleteScheduleSchema,
  updateScheduleSchema,
} from "./schedule.schemas";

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
