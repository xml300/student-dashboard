import { Students } from "@/data/models/students";
import { apiRoute, apiSuccess } from "@/lib/api/handler";

export const GET = apiRoute().handle(async () => {
  const students = await Students.get();
  return apiSuccess(students);
});
