import { useParams } from "react-router-dom";
import type { AdminDeviceByIdGetResponse } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import DeviceDetailClient from "@/modules/devices/components/DeviceDetailClient";

export default function AdminDeviceDetailPage() {
  const { deviceId = "" } = useParams();
  const { data, loading, error } = useApi<AdminDeviceByIdGetResponse>(
    () =>
      api.get<AdminDeviceByIdGetResponse>(
        `admin/devices/${encodeURIComponent(deviceId)}`
      ),
    [deviceId],
    Boolean(deviceId)
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Device not found."}
      </div>
    );
  }

  return (
    <DeviceDetailClient
      initialDevice={{
        uuid: data.uuid,
        name: data.name,
        type: data.type,
        status: data.status,
        owner: data.owner || "",
        ownerRole: data.ownerRole || "Staff",
        authorizedAt: data.authorizedAt ?? null,
        updatedAt: data.updatedAt ?? data.lastSync ?? null,
      }}
    />
  );
}
