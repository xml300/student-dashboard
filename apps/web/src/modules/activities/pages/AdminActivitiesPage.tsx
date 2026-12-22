import { UserRole, type ActivityItem } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import LecturerAdminActivitiesClient from "@/modules/activities/components/LecturerAdminActivitiesClient";

export default function AdminActivitiesPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;

  const { data, loading, error } = useApi<ActivityItem[]>(
    () => api.get<ActivityItem[]>("admin/activities"),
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

  return (
    <LecturerAdminActivitiesClient
      initialActivities={data ?? []}
      isAdmin={isAdmin}
    />
  );
}
