import { getAllAuditLogsWithActors } from "@/data/queries/audit";
import { adminRoute, apiSuccess } from "@/lib/api/handler";

export const GET = adminRoute().handle(async (req) => {
  const limitParam = req.nextUrl?.searchParams.get("limit");
  const parsed = limitParam ? Number.parseInt(limitParam, 10) : 250;
  const limit =
    Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 500) : 250;

  const logs = await getAllAuditLogsWithActors(limit);
  return apiSuccess(logs);
});
