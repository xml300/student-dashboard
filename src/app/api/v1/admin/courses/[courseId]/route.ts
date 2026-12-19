import { Courses } from "@/data/models/courses";
import {
  createApiHandler,
  apiSuccess,
  NotFoundError,
} from "@/lib/api/handler";

export const GET = createApiHandler<{ courseId: string }>(
  async (_request, { params }) => {
    const { courseId } = await params;
    const course = await Courses.getById(courseId);

    if (!course) {
      throw new NotFoundError("Course not found");
    }

    return apiSuccess(course);
  }
);
