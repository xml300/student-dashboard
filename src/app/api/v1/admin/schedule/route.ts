import { LectureSessions } from "@/data/models/lecture-sessions";
import { getAdminScheduleApiRows } from "@/data/queries/schedule";
import {
  apiRoute,
  validateBody,
  requireString,
  requireNumber,
  optionalString,
  optionalNumber,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

export const GET = apiRoute().handle(async () => {
  const schedule = await getAdminScheduleApiRows();

  const formatted = schedule.map((event) => ({
    ...event,
    date: event.date?.toISOString().split("T")[0],
    startTime: event.startTime?.toISOString().split("T")[1]?.slice(0, 5),
    endTime: event.endTime?.toISOString().split("T")[1]?.slice(0, 5),
    location: event.location || "",
  }));

  return apiSuccess(formatted);
});

export const POST = apiRoute()
  .use(
    validateBody((raw) => {
      if (!raw.courseId || !raw.sessionDatetime || !raw.duration) {
        throw new BadRequestError("Missing required fields");
      }
      return {
        courseId: requireString(raw, "courseId", "Missing required fields"),
        sessionDatetime: requireString(
          raw,
          "sessionDatetime",
          "Missing required fields"
        ),
        duration: requireNumber(raw, "duration", "Missing required fields"),
        status: optionalString(raw, "status") ?? "scheduled",
      };
    })
  )
  .handle(async (_req, { body }) => {
    const newSession = await LectureSessions.create({
      courseCode: body.courseId,
      startedAt: new Date(body.sessionDatetime),
      duration: body.duration,
      status: body.status,
    });

    return apiSuccess(newSession, { status: 201 });
  });

export const PUT = apiRoute()
  .use(
    validateBody((raw) => ({
      sessionId: requireNumber(raw, "sessionId", "Missing sessionId"),
      sessionDatetime: optionalString(raw, "sessionDatetime"),
      duration: optionalNumber(raw, "duration"),
    }))
  )
  .handle(async (_req, { body }) => {
    const updatedSession = await LectureSessions.update(body.sessionId, {
      startedAt: body.sessionDatetime ? new Date(body.sessionDatetime) : undefined,
      duration: body.duration,
    });

    return apiSuccess(updatedSession);
  });

export const DELETE = apiRoute()
  .use(
    validateBody((raw) => ({
      sessionId: requireNumber(raw, "sessionId", "Missing sessionId"),
    }))
  )
  .handle(async (_req, { body }) => {
    await LectureSessions.delete(body.sessionId);
    return apiSuccess({ deleted: true });
  });
