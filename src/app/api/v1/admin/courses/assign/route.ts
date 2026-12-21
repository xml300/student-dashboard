import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import {
  createApiHandler,
  apiSuccess,
  UnauthorizedError,
  BadRequestError,
  ConflictError,
} from "@/lib/api/handler";

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  const lecturerId = user.lecturerId;
  const { courseId } = await req.json();
  if (!courseId || !lecturerId) {
    throw new BadRequestError("Missing courseId or lecturerId");
  }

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
