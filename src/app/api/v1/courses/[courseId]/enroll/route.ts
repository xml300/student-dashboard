import { Courses } from "@/data/models/courses";
import { studentRoute, apiSuccess, NotFoundError } from "@/lib/api/handler";

export const POST = studentRoute<{ courseId: string }>().handle(
  async (_req, { user, params }) => {
    const course = await Courses.getByCode(params.courseId);
    if (!course) {
      throw new NotFoundError("Course not found");
    }

    await Courses.enrollStudent(course.code, user.studentId);
    return apiSuccess({ enrolled: true, courseCode: course.code });
  }
);
