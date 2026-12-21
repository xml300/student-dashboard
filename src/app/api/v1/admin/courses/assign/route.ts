import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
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
  .handle(async (_req, { user, body }) => {
    const { courseId } = body;
    const { lecturerId } = user;

    const isAssigned = await Lecturers.isAssignedCourse(lecturerId, courseId);
    if (isAssigned) {
      throw new ConflictError("Course already assigned to this lecturer");
    }

    await Lecturers.assignCourse(lecturerId, courseId);
    await Activities.create({
      userId: user.id,
      category: "Course Management",
      action: "Assigned Course",
      affectedItem: `Course ID: ${courseId}`,
      details: `Assigned course ${courseId} to lecturer ${lecturerId}`,
    });

    return apiSuccess({ courseId, lecturerId });
  });
