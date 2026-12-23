import { CheckCircle2, Smartphone } from "lucide-react";
import Link from "@/components/Link";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { KpiTile, StatusBadge } from "@/components/CivicPrimitives";

interface StudentDeviceSummary {
  device: {
    uuid: string;
    name?: string | null;
    type: string;
    status: string;
  } | null;
}

interface AdminDeviceSummary {
  scope: "admin" | "staff";
  totalDevices: number;
  activeDevices: number;
}

function KpiTileSkeleton() {
  return (
    <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
      <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-8 w-16 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-3 w-28 rounded-[4px] bg-surface-muted animate-pulse" />
    </div>
  );
}

export function StudentDeviceKpiWidget() {
  const { data, loading } = useApi<StudentDeviceSummary>(
    () => api.get<StudentDeviceSummary>("device/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const authorized =
    data?.device && (data.device.status ?? "").toLowerCase() === "active";

  return (
    <KpiTile
      label="Authorized Device"
      value={data ? (authorized ? "Verified" : "Unpaired") : "—"}
      context={
        !data
          ? "Unavailable"
          : data.device
            ? data.device.type
            : "Pair a device for check-ins"
      }
      tone={data ? (authorized ? "verified" : "late") : "default"}
      icon={<Smartphone className="h-4 w-4" />}
      href="/device"
    />
  );
}

export function StudentProfileDeviceStat() {
  const { data, loading } = useApi<StudentDeviceSummary>(
    () => api.get<StudentDeviceSummary>("device/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const authorized =
    data?.device && (data.device.status ?? "").toLowerCase() === "active";

  return (
    <KpiTile
      label="Device Status"
      value={data ? (authorized ? "Authorized" : "Not Paired") : "—"}
      tone={data ? (authorized ? "verified" : "default") : "default"}
      icon={<Smartphone className="h-4 w-4" />}
      href="/device"
    />
  );
}

export function AdminOverviewDeviceKpi({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error } = useApi<AdminDeviceSummary>(
    () => api.get<AdminDeviceSummary>("admin/devices/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  return (
    <KpiTile
      label={isAdmin ? "Campus Devices" : "My Devices"}
      value={data ? data.totalDevices : "—"}
      delta={data ? `${data.activeDevices} active` : undefined}
      context={error || !data ? "Unavailable" : "Authorized classroom hardware"}
      icon={<Smartphone className="h-4 w-4" />}
      href="/admin/devices"
    />
  );
}

export function AdminProfileDeviceStat({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading } = useApi<AdminDeviceSummary>(
    () => api.get<AdminDeviceSummary>("admin/devices/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  return (
    <KpiTile
      label={isAdmin ? "Campus Devices" : "Authorized Devices"}
      value={data ? data.totalDevices : "—"}
      icon={<Smartphone className="h-4 w-4" />}
      href="/admin/devices"
    />
  );
}

export function ClaimDeviceReadinessBadge() {
  const { data } = useApi<AdminDeviceSummary>(
    () => api.get<AdminDeviceSummary>("admin/devices/summary"),
    []
  );

  if (!data) return null;
  const ready = data.activeDevices > 0;

  return (
    <section className="rounded-[8px] border border-border bg-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface-muted text-primary">
          {ready ? (
            <CheckCircle2 className="h-4 w-4 text-status-present" />
          ) : (
            <Smartphone className="h-4 w-4" />
          )}
        </span>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-foreground">
              Faculty Hardware Readiness
            </p>
            <StatusBadge
              status={ready ? "authorized" : "pending"}
              label={ready ? `${data.activeDevices} active` : "Action needed"}
              size="sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {ready
              ? "Your account has authorized hardware ready for classroom verification."
              : "Register a phone or laptop to host classroom verification."}
          </p>
        </div>
      </div>

      <Link
        href="/admin/devices"
        className="btn-secondary inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs shrink-0"
      >
        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Manage Devices</span>
      </Link>
    </section>
  );
}
