import { Activities } from "@/data/models/activities";
import {
  getAllActivitiesOrdered,
  getAssignedCourseCodes,
  getScopedLecturerActivities,
} from "@/data/queries/activity";
import { authRoute, apiSuccess } from "@/lib/api/handler";
import { UserRole } from "@/types/auth";

export const GET = authRoute().handle(async (_req, { user }) => {
  if (user.roleId === UserRole.ADMIN) {
    const activities = await getAllActivitiesOrdered();
    return apiSuccess(activities);
  }

  if (user.roleId === UserRole.LECTURER) {
    const assignedCodes = await getAssignedCourseCodes(
      user.lecturerId ?? user.id
    );
    const activities = await getScopedLecturerActivities(
      user.id,
      assignedCodes
    );
    return apiSuccess(activities);
  }

  const activities = await Activities.getByUserId(user.id);
  return apiSuccess(activities);
});
