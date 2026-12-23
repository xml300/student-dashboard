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
    uuid: d.uuid,
    name: d.name || d.type || "Unnamed Device",
    type: d.type || "Laptop",
    status: d.status,
    owner: d.owner || user?.name || "",
    ownerRole: d.ownerRole || (isAdmin ? "Admin" : "Lecturer"),
    authorizedAt: d.authorizedAt ?? null,
    updatedAt: d.updatedAt ?? null,
  }));

  return (
    <DevicesManagementClient
      initialDevices={initialDevices}
      isAdmin={isAdmin}
    />
  );
}
