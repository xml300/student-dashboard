import { getCurrentUser } from "@/lib/auth";
import ActivitiesClient from "./ActivitiesClient";
import { Activities } from "@/data/models/activities";

export const dynamic = "force-dynamic";

export default async function ActivitiesPage() {
  const user = await getCurrentUser();
  if (!user) {
    return <ActivitiesClient initialActivities={[]} />;
  }
  const userId = user.id;
  const activities = await Activities.getByUserId(userId);
  activities.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return <ActivitiesClient initialActivities={activities} />;
}
