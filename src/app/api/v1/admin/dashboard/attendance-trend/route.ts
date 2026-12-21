import { apiRoute, validateQuery, apiSuccess } from "@/lib/api/handler";
import { getTrendDataByRange } from "@/data/queries/admin-dashboard";

export const GET = apiRoute()
  .use(
    validateQuery((searchParams) => ({
      range: searchParams.get("range") || "weekly",
    }))
  )
  .handle(async (_req, { query }) => {
    const trendData = await getTrendDataByRange();
    const trend =
      query.range === "monthly"
        ? trendData.monthly
        : query.range === "semester"
          ? trendData.semester
          : trendData.weekly;

    return apiSuccess(trend);
  });
