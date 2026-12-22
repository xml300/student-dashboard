import { UserRole, type ScheduleEvent } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import LecturerScheduleClient from "@/modules/schedule/components/LecturerScheduleClient";

export default function AdminSchedulePage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;

  const { data, loading, error } = useApi<ScheduleEvent[]>(
    () => api.get<ScheduleEvent[]>("admin/schedule"),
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
    <LecturerScheduleClient initialEvents={data ?? []} isAdmin={isAdmin} />
  );
}
