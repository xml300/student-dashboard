import { Courses } from "@/data/models/courses";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const courses = await Courses.get();
  return apiSuccess(courses);
});
