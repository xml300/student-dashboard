import { createApiHandler, apiSuccess } from "@/lib/api/handler";
import { getAllStudentsSummary } from "@/data/queries/student";

export const GET = createApiHandler(async () => {
  const allStudents = await getAllStudentsSummary();
  return apiSuccess(allStudents);
});
