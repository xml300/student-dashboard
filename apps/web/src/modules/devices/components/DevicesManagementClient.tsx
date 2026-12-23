import React, { useState, useMemo } from "react";
import Link from "@/components/Link";
import {
  Search,
  ArrowRight,
  Plus,
  Smartphone,
  Monitor,
  Tablet,
  Radio,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import AddDeviceModal from "./AddDeviceModal";
import { api } from "@/lib/api";
import {
  SectionHeader,
  KpiStrip,
  StatusBadge,
  EmptyState,
} from "@/components/CivicPrimitives";

import type { AdminDevicePostResponse } from "@attendiq/shared";

export interface ManagedDeviceItem {
  uuid: string;
  name: string;
  type: string;
  status: string;
  owner: string;
  ownerRole: string;
  authorizedAt: string | null;
  updatedAt: string | null;
}

interface DevicesManagementClientProps {
  initialDevices: ManagedDeviceItem[];
  isAdmin: boolean;
}

function normStatus(status?: string | null): string {
  return (status ?? "").trim().toLowerCase();
}

function getDeviceIcon(type?: string) {
  const lower = (type || "").toLowerCase();
  if (lower.includes("laptop") || lower.includes("desktop")) {
    return <Monitor className="h-4 w-4" />;
  }
  if (lower.includes("tablet")) {
    return <Tablet className="h-4 w-4" />;
  }
  return <Smartphone className="h-4 w-4" />;
}

export default function DevicesManagementClient({
  initialDevices,
  isAdmin,
}: DevicesManagementClientProps) {
  const [activeTab, setActiveTab] = useState<"all" | "active" | "inactive" | "revoked">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [devices, setDevices] = useState<ManagedDeviceItem[]>(initialDevices);
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileVisibleCount, setMobileVisibleCount] = useState(10);

  const counts = useMemo(() => {
    const active = devices.filter((d) =>
      ["active", "authorized", "online"].includes(normStatus(d.status))
    ).length;
    const inactive = devices.filter((d) =>
      ["inactive", "offline", "pending"].includes(normStatus(d.status))
    ).length;
    const revoked = devices.filter((d) =>
      ["revoked", "blocked"].includes(normStatus(d.status))
    ).length;
    return { all: devices.length, active, inactive, revoked };
  }, [devices]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((device) => {
      const s = normStatus(device.status);
      const tabMatch =
        activeTab === "all" ||
        (activeTab === "active" && ["active", "authorized", "online"].includes(s)) ||
        (activeTab === "inactive" && ["inactive", "offline", "pending"].includes(s)) ||
        (activeTab === "revoked" && ["revoked", "blocked"].includes(s));

      const queryMatch =
        !q ||
        device.name.toLowerCase().includes(q) ||
        device.type.toLowerCase().includes(q) ||
        device.uuid.toLowerCase().includes(q) ||
        device.owner.toLowerCase().includes(q) ||
        device.ownerRole.toLowerCase().includes(q);
      return tabMatch && queryMatch;
    });
  }, [devices, activeTab, searchQuery]);

  const handleAddDevice = async (device: {
    deviceName: string;
    deviceType: "Laptop" | "Phone";
    status: string;
  }) => {
    const created = await api.post<AdminDevicePostResponse>("/admin/devices", {
      name: device.deviceName,
      type: device.deviceType,
      status: device.status,
    });
    if (created?.uuid) {
      setDevices((prev) => [
        {
          uuid: created.uuid,
          name: created.name || device.deviceName,
          type: created.type || device.deviceType,
          status: created.status || device.status,
          owner: created.owner || (isAdmin ? "Campus Registry" : "You"),
          ownerRole: created.ownerRole || (isAdmin ? "Admin" : "Lecturer"),
          authorizedAt: created.authorizedAt ?? new Date().toISOString(),
          updatedAt: created.updatedAt ?? new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Admin · Hardware Registry" : "Staff Portal · My Hardware"}
        folio={`${counts.all} ${counts.all === 1 ? "DEVICE" : "DEVICES"}`}
        title={isAdmin ? "Campus Authorized Devices" : "My Authorized Devices"}
        subtitle={
          isAdmin
            ? "Inspect and govern every registered phone, laptop, and classroom beacon terminal across campus."
            : "Manage devices authorized to broadcast or record attendance for your sessions."
        }
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            Register Device
          </button>
        }
      />

      <KpiStrip
        columns={3}
        items={[
          {
            label: isAdmin ? "Total Devices" : "My Devices",
            value: counts.all,
            context: "Registered UUIDs",
            icon: <Radio />,
          },
          {
            label: "Active / Authorized",
            value: counts.active,
            tone: counts.active > 0 ? "present" : "default",
            context: "Ready for check-ins",
            icon: <ShieldCheck />,
          },
          {
            label: "Inactive / Revoked",
            value: counts.inactive + counts.revoked,
            tone: counts.revoked > 0 ? "absent" : "default",
            context: `${counts.inactive} inactive · ${counts.revoked} revoked`,
            icon: <ShieldAlert />,
          },
        ]}
      />

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter devices by status"
          className="w-full grid grid-cols-2 sm:w-auto sm:inline-flex items-center p-1 rounded-[6px] bg-surface-muted border border-border gap-0.5 sm:gap-0"
        >
          {(["all", "active", "inactive", "revoked"] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(tab)}
                className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 text-xs font-medium rounded-[4px] capitalize ledger-motion cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? "bg-surface text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono-tabular text-[11px] text-muted-foreground">
                  {counts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
          <input
            type="search"
            aria-label="Search devices by owner, UUID, or type"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search owner, UUID, or type..."
            className="admin-input pl-9"
          />
        </div>
      </div>

      {filteredDevices.length === 0 ? (
        <EmptyState
          icon={<Smartphone />}
          title={devices.length === 0 ? "No authorized devices yet" : "No matching devices"}
          description={
            devices.length === 0
              ? "Register a laptop, tablet, or phone to enable attendance capture."
              : "Try clearing your search or switching status filters."
          }
          action={
            devices.length === 0 ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="btn-primary min-h-[44px]"
              >
                <Plus className="h-4 w-4" />
                Register Device
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-2.5 px-4 text-left">Device</th>
                  <th scope="col" className="py-2.5 px-4 text-left">Hardware UUID</th>
                  <th scope="col" className="py-2.5 px-4 text-left">Owner</th>
                  <th scope="col" className="py-2.5 px-4 text-left">Role</th>
                  <th scope="col" className="py-2.5 px-4 text-left">Status</th>
                  <th scope="col" className="py-2.5 px-4 text-left">Updated</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDevices.map((device) => {
                  const isAuth = ["active", "authorized", "online"].includes(
                    normStatus(device.status)
                  );
                  return (
                    <tr key={device.uuid} className="hover:bg-surface-muted/40 ledger-motion">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="h-7 w-7 rounded-[6px] border border-border bg-surface-muted text-foreground flex items-center justify-center shrink-0">
                            {getDeviceIcon(device.type)}
                          </span>
                          <div className="leading-tight">
                            <div className="font-medium text-foreground text-sm">{device.name}</div>
                            <div className="font-mono-tabular text-[11px] text-muted-foreground">
                              {device.type}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-muted-foreground max-w-[200px] truncate">
                        {device.uuid}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-foreground text-sm">
                        {device.owner}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-foreground/80">
                        {device.ownerRole}
                      </td>
                      <td className="py-2.5 px-4">
                        {isAuth ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-status-present">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Authorized</span>
                          </span>
                        ) : (
                          <StatusBadge status={device.status} size="sm" />
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-muted-foreground whitespace-nowrap">
                        {device.updatedAt
                          ? new Date(device.updatedAt).toLocaleString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <Link
                          href={`/admin/devices/${encodeURIComponent(device.uuid)}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
                        >
                          Manage
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden divide-y divide-border">
            {filteredDevices.slice(0, mobileVisibleCount).map((device) => (
              <div key={device.uuid} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-9 w-9 rounded-[6px] border border-border bg-surface-muted text-foreground flex items-center justify-center shrink-0">
                      {getDeviceIcon(device.type)}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm font-medium text-foreground truncate">
                        {device.name}
                      </h2>
                      <p className="font-mono-tabular text-[11px] text-muted-foreground truncate">
                        {device.owner} · {device.ownerRole}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={device.status} size="sm" />
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                  <span className="font-mono-tabular text-muted-foreground truncate max-w-[60%]">
                    {device.updatedAt
                      ? new Date(device.updatedAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : device.type}
                  </span>
                  <Link
                    href={`/admin/devices/${encodeURIComponent(device.uuid)}`}
                    className="inline-flex items-center gap-1 min-h-[44px] px-2 font-medium text-primary hover:underline shrink-0"
                  >
                    Manage
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}

            {filteredDevices.length > 10 && (
              <div className="p-3 bg-surface-muted/40 flex items-center justify-center">
                {mobileVisibleCount < filteredDevices.length ? (
                  <button
                    type="button"
                    onClick={() =>
                      setMobileVisibleCount((prev) =>
                        Math.min(prev + 10, filteredDevices.length)
                      )
                    }
                    className="btn-secondary w-full min-h-[44px] justify-center text-xs"
                  >
                    Show more ({filteredDevices.length - mobileVisibleCount} remaining)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMobileVisibleCount(10)}
                    className="btn-secondary w-full min-h-[44px] justify-center text-xs"
                  >
                    Show first 10
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <AddDeviceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={handleAddDevice}
      />
    </div>
  );
}
