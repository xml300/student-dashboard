import type { Activity } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import ActivitiesClient from "@/modules/activities/components/ActivitiesClient";

export default function StudentActivitiesPage() {
  const { data, loading, error } = useApi<Activity[]>(
    () => api.get<Activity[]>("activities"),
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error}
      </div>
    );
  }

  return <ActivitiesClient initialActivities={data ?? []} />;
}
