import { Students } from "@/data/models/students";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const students = await Students.get();
  return apiSuccess(students);
});
