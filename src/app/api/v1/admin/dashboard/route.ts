import { createApiHandler, apiSuccess } from "@/lib/api/handler";
import { getAdminDashboardApiSummary } from "@/data/queries/admin-dashboard";

export const GET = createApiHandler(async () => {
  const summary = await getAdminDashboardApiSummary();

  return apiSuccess({
    numStudents: summary.numStudents,
    attendanceRecords: summary.attendanceRate,
    numDevices: summary.numDevices,
    activities: summary.recentActivities,
  });
});
