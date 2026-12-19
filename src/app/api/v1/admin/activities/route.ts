import { Activities } from "@/data/models/activities";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const activities = await Activities.get();
  return apiSuccess(activities);
});
