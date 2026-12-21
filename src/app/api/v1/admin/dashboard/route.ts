import { apiRoute, apiSuccess } from "@/lib/api/handler";
import { getAdminDashboardApiSummary } from "@/data/queries/admin-dashboard";

export const GET = apiRoute().handle(async () => {
  const summary = await getAdminDashboardApiSummary();

  return apiSuccess({
    numStudents: summary.numStudents,
    attendanceRecords: summary.attendanceRate,
    numDevices: summary.numDevices,
    activities: summary.recentActivities,
  });
});
