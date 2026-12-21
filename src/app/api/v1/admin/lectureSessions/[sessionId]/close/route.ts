import { Activities } from "@/data/models/activities";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { Lecturers } from "@/data/models/lecturers";
import { recordAuditLog } from "@/lib/audit";
import { UserRole } from "@/types/auth";
import {
  authRoute,
  validateParams,
  requirePositiveInt,
  apiSuccess,
  ForbiddenError,
  NotFoundError,
} from "@/lib/api/handler";

export const POST = authRoute<{ sessionId: string }>()
  .use(
    validateParams((params) => ({
      sessionId: requirePositiveInt(params.sessionId, "sessionId"),
    }))
  )
  .handle(async (req, { user, params }) => {
    const session = await LectureSessions.getById(params.sessionId);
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
      return apiSuccess({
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

    return apiSuccess({
      sessionId: updated.id,
      status: updated.status,
      endedAt: updated.endedAt,
      alreadyClosed: false,
    });
  });
