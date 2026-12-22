import type { AuditLogItem } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import AuditLogsClient from "@/modules/audit-logs/components/AuditLogsClient";

export default function AdminAuditLogsPage() {
  const { data, loading, error } = useApi<AuditLogItem[]>(
    () => api.get<AuditLogItem[]>("admin/audit-logs"),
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

  return <AuditLogsClient initialLogs={data ?? []} />;
}
