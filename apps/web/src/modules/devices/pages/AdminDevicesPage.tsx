import { UserRole, type AdminDeviceListItem } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import DevicesManagementClient, {
  type ManagedDeviceItem,
} from "@/modules/devices/components/DevicesManagementClient";

export default function AdminDevicesPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;

  const { data, loading, error } = useApi<AdminDeviceListItem[]>(
    () => api.get<AdminDeviceListItem[]>("admin/devices"),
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

  const initialDevices: ManagedDeviceItem[] = (data ?? []).map((d) => ({
    id: d.id,
    name: d.name || `Device #${d.id}`,
    uuid: d.model || d.name || String(d.id),
    type: d.type || "Laptop",
    status: d.status,
    owner: d.owner || user?.name || "",
    ownerRole: isAdmin ? "Admin" : "Lecturer",
    authorizedAt: null,
    lastSync: null,
  }));

  return (
    <DevicesManagementClient
      initialDevices={initialDevices}
      isAdmin={isAdmin}
    />
  );
}
