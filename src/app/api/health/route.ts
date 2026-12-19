import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  return apiSuccess("API is alive");
});
