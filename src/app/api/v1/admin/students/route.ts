import { apiRoute, apiSuccess } from "@/lib/api/handler";
import { getAllStudentsSummary } from "@/data/queries/student";

export const GET = apiRoute().handle(async () => {
  const allStudents = await getAllStudentsSummary();
  return apiSuccess(allStudents);
});
