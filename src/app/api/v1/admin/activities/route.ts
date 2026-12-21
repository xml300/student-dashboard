import { Activities } from "@/data/models/activities";
import { apiRoute, apiSuccess } from "@/lib/api/handler";

export const GET = apiRoute().handle(async () => {
  const activities = await Activities.get();
  return apiSuccess(activities);
});
