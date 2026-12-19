"use client";
import React, { useState } from "react";
import {
  MagnifyingGlassIcon,
  ArrowRightIcon,
  PlusIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  DevicePhoneMobileIcon,
  ComputerDesktopIcon,
  DeviceTabletIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import AddDeviceModal from "@/components/admin/modals/AddDeviceModal";
import { Device } from "@/types/data";
import { api } from "@/lib/api";

interface DevicesManagementClientProps {
  initialDevices: Device[];
}

const DevicesManagementClient: React.FC<DevicesManagementClientProps> = ({
  initialDevices,
}) => {
  const [activeTab, setActiveTab] = useState<"all" | "active" | "inactive" | "maintenance">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [devices, setDevices] = useState<Device[]>(initialDevices);
  const [modalOpen, setModalOpen] = useState(false);

  const filteredDevices = devices.filter((device) => {
    const tabMatch = activeTab === "all" || device.status === activeTab;
    const q = searchQuery.trim().toLowerCase();
    const queryMatch =
      !q ||
      device.name?.toLowerCase().includes(q) ||
      device.type?.toLowerCase().includes(q) ||
      device.model?.toLowerCase().includes(q) ||
      device.owner?.toLowerCase().includes(q) ||
      String(device.id).toLowerCase().includes(q);
    return tabMatch && queryMatch;
  });

  const counts = {
    all: devices.length,
    active: devices.filter((d) => d.status === "active").length,
    inactive: devices.filter((d) => d.status === "inactive").length,
    maintenance: devices.filter((d) => d.status === "maintenance").length,
  };

  const getDeviceIcon = (type?: string) => {
    const lower = (type || "").toLowerCase();
    if (lower.includes("laptop") || lower.includes("desktop")) {
      return <ComputerDesktopIcon className="h-5 w-5" />;
    }
    if (lower.includes("tablet")) {
      return <DeviceTabletIcon className="h-5 w-5" />;
    }
    return <DevicePhoneMobileIcon className="h-5 w-5" />;
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircleIcon className="h-3.5 w-3.5" />
            Active
          </span>
        );
      case "inactive":
        return (
          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-surface-subtle text-muted-foreground font-medium">
            <XCircleIcon className="h-3.5 w-3.5" />
            Inactive
          </span>
        );
      case "maintenance":
        return (
          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-medium">
            <ExclamationTriangleIcon className="h-3.5 w-3.5" />
            Maintenance
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center text-xs px-2.5 py-0.5 rounded-full bg-surface-subtle text-muted-foreground font-medium capitalize">
            {status}
          </span>
        );
    }
  };

  const handleAddDevice = async (device: {
    deviceName: string;
    deviceType: string;
    deviceUUID: string;
    status: string;
  }) => {
    const created = await api.post<Device>("/admin/devices", device);
    if (created && created.id) {
      setDevices((prev) => [created, ...prev]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Devices
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor and authorize Bluetooth/hardware attendance terminals across lecture halls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-primary-accent text-white rounded-lg hover:brightness-105 shadow-sm shadow-primary-accent/20 transition-all cursor-pointer"
        >
          <PlusIcon className="h-4 w-4" />
          Add Device
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="inline-flex items-center p-1 rounded-lg bg-surface-subtle border border-border-color self-start overflow-x-auto max-w-full">
          {(["all", "active", "inactive", "maintenance"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === tab
                  ? "bg-card-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab}</span>
              <span className="font-mono text-[11px] opacity-70">{counts[tab]}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search devices, model, or owner..."
            className="admin-input pl-9"
          />
        </div>
      </div>

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredDevices.map((device) => (
          <div
            key={device.id}
            className="admin-card flex flex-col justify-between hover:border-primary-accent/40 hover:shadow-md transition-all group"
          >
            <div className="p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center shrink-0">
                    {getDeviceIcon(device.type)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground truncate group-hover:text-primary-accent transition-colors">
                      {device.name}
                    </h2>
                    <div className="text-xs font-mono text-muted-foreground">
                      DEV_{device.id} · {device.type}
                    </div>
                  </div>
                </div>
                {renderStatusBadge(device.status)}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border-color text-xs">
                <div>
                  <div className="text-muted-foreground">Model</div>
                  <div className="font-medium text-foreground mt-0.5 truncate">
                    {device.model || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Owner</div>
                  <div className="font-medium text-foreground mt-0.5 truncate">
                    {device.owner || "—"}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-border-color bg-surface-subtle/40 rounded-b-[0.875rem] flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Telemetry & actions</span>
              <Link
                href={`/admin/devices/${device.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-accent hover:underline"
              >
                Manage device
                <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        ))}

        {/* Add New Device Tile */}
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[200px] rounded-[0.875rem] border-2 border-dashed border-border-color flex flex-col items-center justify-center p-8 text-muted-foreground hover:border-primary-accent hover:text-primary-accent hover:bg-primary-accent/[0.03] transition-all cursor-pointer"
        >
          <div className="h-11 w-11 rounded-full bg-surface-subtle flex items-center justify-center mb-3">
            <PlusIcon className="h-5 w-5" />
          </div>
          <span className="text-sm font-semibold">Register New Device</span>
          <span className="text-xs text-muted-foreground mt-1">
            Authorize a tablet, laptop, or phone
          </span>
        </button>
      </div>

      {filteredDevices.length === 0 && (
        <div className="admin-card p-10 text-center">
          <p className="text-sm font-medium text-foreground">No devices found</p>
          <p className="text-xs text-muted-foreground mt-1">
            Try clearing your search or switching status filters.
          </p>
        </div>
      )}

      <AddDeviceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={handleAddDevice}
      />
    </div>
  );
};

export default DevicesManagementClient;
