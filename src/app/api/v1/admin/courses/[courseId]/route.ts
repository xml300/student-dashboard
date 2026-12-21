import { Courses } from "@/data/models/courses";
import { apiRoute, apiSuccess, NotFoundError } from "@/lib/api/handler";

export const GET = apiRoute<{ courseId: string }>().handle(
  async (_req, { params }) => {
    const course = await Courses.getById(params.courseId);

    if (!course) {
      throw new NotFoundError("Course not found");
    }

    return apiSuccess(course);
  }
);
