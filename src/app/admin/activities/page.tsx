import { Activities } from '@/data/models/activities';
import LecturerAdminActivitiesClient, { ExtenActivity } from './LecturerAdminActivitiesClient';

export default async function LecturerAdminActivitiesPage() {
  const activityRows = await Activities.get();
  
  const formattedActivities = activityRows.map(activity => ({
    ...activity,
    id: activity.id,
    timestamp: activity.timestamp ? new Date(activity.timestamp) : null,
    user: '',
    userName: '',
  })) as ExtenActivity[];
  return <LecturerAdminActivitiesClient initialActivities={formattedActivities} />;
}
