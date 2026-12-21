import { apiRoute, apiSuccess } from "@/lib/api/handler";

export const GET = apiRoute().handle(async () => {
  return apiSuccess("API is alive");
});
