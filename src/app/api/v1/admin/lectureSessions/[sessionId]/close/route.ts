import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { courseAssignments } from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { UserRole } from "@/types/auth";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/api/handler";

export const POST = createApiHandler<{ sessionId: string }>(
  async (_req, { params }) => {
    const user = await getCurrentUser();
    if (!user) {
      throw new UnauthorizedError("Unauthorized");
    }

    const { sessionId } = await params;
    const parsedSessionId = Number(sessionId);
    if (!Number.isInteger(parsedSessionId) || parsedSessionId <= 0) {
      throw new BadRequestError("Invalid sessionId");
    }

    const session = await LectureSessions.getById(parsedSessionId);
    if (!session) {
      throw new NotFoundError("Lecture session not found");
    }

    const isAdmin = user.roleId === UserRole.ADMIN;
    if (!isAdmin) {
      if (user.roleId !== UserRole.LECTURER || !session.courseCode) {
        throw new ForbiddenError("Forbidden");
      }
      const assignments = await db
        .select({ assigneeId: courseAssignments.assigneeId })
        .from(courseAssignments)
        .where(eq(courseAssignments.courseCode, session.courseCode));
      const isAssigned = assignments.some(
        (a) => a.assigneeId === (user.lecturerId ?? user.id)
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

    await Activities.create({
      userId: user.id,
      category: "Course Management",
      action: "Closed lecture session",
      affectedItem: session.courseCode ?? String(session.id),
      details: `Session ${session.id} closed for course ${session.courseCode ?? "unknown"}`,
    });

    return apiSuccess({
      sessionId: updated.id,
      status: updated.status,
      endedAt: updated.endedAt,
      alreadyClosed: false,
    });
  }
);
