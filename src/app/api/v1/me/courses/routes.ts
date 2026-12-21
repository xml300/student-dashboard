import { Courses } from "@/data/models/courses";
import { studentRoute, apiSuccess } from "@/lib/api/handler";

export const GET = studentRoute().handle(async (_req, { user }) => {
  const courses = await Courses.getByStudentId(user.studentId);
  return apiSuccess(courses);
});
