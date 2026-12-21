import { createApiHandler, apiSuccess } from "@/lib/api/handler";
import { getTrendDataByRange } from "@/data/queries/admin-dashboard";

export const GET = createApiHandler(async (request) => {
  const url = new URL(request.url);
  const range = url.searchParams.get("range") || "weekly";

  const trendData = await getTrendDataByRange();
  const trend =
    range === "monthly"
      ? trendData.monthly
      : range === "semester"
        ? trendData.semester
        : trendData.weekly;

  return apiSuccess(trend);
});
