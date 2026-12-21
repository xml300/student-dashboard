import { Courses } from "@/data/models/courses";
import { apiRoute, apiSuccess } from "@/lib/api/handler";

export const GET = apiRoute().handle(async () => {
  const courses = await Courses.get();
  return apiSuccess(courses);
});
