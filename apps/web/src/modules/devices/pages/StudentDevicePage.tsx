import type { DeviceAuthorizeGetResponse } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { formatLedgerDate } from "@/lib/format";
import DeviceClient, { type StudentDeviceData } from "@/modules/devices/components/DeviceClient";

export default function StudentDevicePage() {
  const { data, loading } = useApi<DeviceAuthorizeGetResponse | null>(
    async () => {
      try {
        return await api.get<DeviceAuthorizeGetResponse>("device/authorize");
      } catch {
        return null;
      }
    },
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  const initialDevice: StudentDeviceData | null = data
    ? {
        id: 1,
        uuid: data.uuid,
        type: data.type || "Device",
        status: data.status,
        authorizedAtLabel: data.authorizedAt
          ? formatLedgerDate(data.authorizedAt)
          : "—",
        updatedAtLabel: data.authorizedAt
          ? formatLedgerDate(data.authorizedAt)
          : "—",
      }
    : null;

  return <DeviceClient initialDevice={initialDevice} />;
}
