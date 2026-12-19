import { Courses } from "@/data/models/courses";
import { getCurrentUser } from "@/lib/auth";
import {
  createApiHandler,
  apiSuccess,
  ForbiddenError,
  NotFoundError,
} from "@/lib/api/handler";

export const POST = createApiHandler<{ courseId: string }>(
  async (_request, { params }) => {
    const { courseId } = await params;
    const user = await getCurrentUser();
    if (!user || !user.studentId) {
      throw new ForbiddenError("Forbidden");
    }

    const course = await Courses.getByCode(courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    await Courses.enrollStudent(course.code, user.studentId);
    return apiSuccess({ enrolled: true, courseCode: course.code });
  }
);
