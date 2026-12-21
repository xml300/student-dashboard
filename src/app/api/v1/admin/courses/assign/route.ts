import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import { recordAuditLog } from "@/lib/audit";
import {
  lecturerRoute,
  validateBody,
  requireString,
  apiSuccess,
  ConflictError,
} from "@/lib/api/handler";

export const POST = lecturerRoute()
  .use(
    validateBody((raw) => ({
      courseId: requireString(raw, "courseId", "Missing courseId or lecturerId"),
    }))
  )
  .handle(async (req, { user, body }) => {
    const { courseId } = body;
    const { lecturerId } = user;

    const isAssigned = await Lecturers.isAssignedCourse(lecturerId, courseId);
    if (isAssigned) {
      throw new ConflictError("Course already assigned to this lecturer");
    }

    await Lecturers.assignCourse(lecturerId, courseId);
    await Promise.all([
      Activities.create({
        userId: user.id,
        courseCode: courseId,
        category: "Course Management",
        action: "Assigned Course",
        affectedItem: `Course ID: ${courseId}`,
        details: `Assigned course ${courseId} to lecturer ${lecturerId}`,
      }),
      recordAuditLog(req, user, {
        action: "course.assigned",
        entityType: "course",
        entityId: courseId,
        metadata: { lecturerId },
      }),
    ]);

    return apiSuccess({ courseId, lecturerId });
  });
