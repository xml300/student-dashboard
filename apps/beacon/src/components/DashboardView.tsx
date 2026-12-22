import { useState, type FormEvent } from "react";
import {
  BEACON_DISCOVERY_SERVICE_UUID,
  BEACON_TOKEN_CHARACTERISTIC_UUID,
  type BeaconMode,
} from "@attendiq/shared";
import {
  Power,
  Pencil,
  Check,
  X,
  Copy,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Wifi,
  WifiOff,
  Laptop,
  Smartphone,
} from "lucide-react";
import type { BeaconProfile, BeaconSnapshot } from "../lib/tauri";
import { SignalVisualizer } from "./SignalVisualizer";

export type DashboardTab = "beacon" | "identity" | "telemetry";

interface DashboardViewProps {
  tab: DashboardTab;
  snapshot: BeaconSnapshot;
  profile: BeaconProfile;
  busy: boolean;
  onToggleAdvertising: () => Promise<void>;
  onRename: (newName: string) => Promise<void>;
  onModeChange: (mode: BeaconMode, autoStart: boolean) => Promise<void>;
  onRecheckCaps: () => Promise<void>;
  onUnregister: () => Promise<void>;
}

function formatClock(unixSec: number | null): string {
  if (!unixSec) return "Pending";
  return new Date(unixSec * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function DashboardView({
  tab,
  snapshot,
  profile,
  busy,
  onToggleAdvertising,
  onRename,
  onModeChange,
  onRecheckCaps,
  onUnregister,
}: DashboardViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.serverName);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmUnregister, setConfirmUnregister] = useState(false);

  const isAdvertising = snapshot.state === "advertising";
  const isStarting = snapshot.state === "starting";
  const { capabilities } = snapshot;

  const copyValue = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const submitRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    await onRename(draftName.trim());
    setEditingName(false);
  };

  /* TAB 1: TRANSMITTER COMMAND CENTER */
  if (tab === "beacon") {
    return (
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Main Transmitter Panel */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <section className="ledger-card p-6 flex flex-col items-center text-center gap-5">
            <div
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 border font-mono-ledger text-[10px] font-medium uppercase tracking-[0.12em]"
              style={{
                backgroundColor: isAdvertising
                  ? "var(--status-active-soft)"
                  : snapshot.state === "error"
                    ? "var(--status-danger-soft)"
                    : "var(--surface-muted)",
                borderColor: isAdvertising
                  ? "color-mix(in oklch, var(--status-active) 35%, transparent)"
                  : snapshot.state === "error"
                    ? "color-mix(in oklch, var(--status-danger) 35%, transparent)"
                    : "var(--border)",
                color: isAdvertising
                  ? "var(--status-active)"
                  : snapshot.state === "error"
                    ? "var(--status-danger)"
                    : "var(--ink-muted)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isAdvertising
                    ? "var(--status-active)"
                    : snapshot.state === "error"
                      ? "var(--status-danger)"
                      : "var(--ink-muted)",
                }}
              />
              {isAdvertising
                ? "Broadcasting · BLE GATT"
                : isStarting
                  ? "Initializing Radio"
                  : snapshot.state === "error"
                    ? "Transmitter Error"
                    : "Standby · Radio Idle"}
            </div>

            <SignalVisualizer state={snapshot.state} />

            <div className="w-full">
              {editingName ? (
                <form
                  onSubmit={submitRename}
                  className="flex items-center gap-1.5 max-w-xs mx-auto"
                >
                  <input
                    type="text"
                    maxLength={20}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="ledger-input text-center font-medium py-1.5"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    title="Save name"
                    className="p-2 rounded-md cursor-pointer"
                    style={{
                      backgroundColor: "var(--primary)",
                      color: "var(--primary-fg)",
                    }}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    title="Cancel"
                    className="p-2 rounded-md border cursor-pointer"
                    style={{
                      borderColor: "var(--border)",
                      color: "var(--ink-muted)",
                    }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-center gap-1.5">
                  <h2 className="font-display text-3xl font-medium tracking-tight">
                    {profile.serverName}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(profile.serverName);
                      setEditingName(true);
                    }}
                    title="Rename beacon"
                    className="p-1.5 rounded-md transition-colors cursor-pointer"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <p
                className="font-mono-ledger text-xs mt-1"
                style={{ color: "var(--ink-muted)" }}
              >
                {profile.username} · Device #{profile.deviceId}
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleAdvertising}
              disabled={busy}
              className="w-full max-w-sm rounded-lg py-3 px-4 text-sm font-medium flex items-center justify-center gap-2 border transition-all disabled:opacity-50 cursor-pointer"
              style={
                isAdvertising
                  ? {
                      backgroundColor: "var(--status-danger-soft)",
                      borderColor:
                        "color-mix(in oklch, var(--status-danger) 40%, transparent)",
                      color: "var(--status-danger)",
                    }
                  : {
                      backgroundColor: "var(--primary)",
                      borderColor: "var(--primary)",
                      color: "var(--primary-fg)",
                    }
              }
            >
              <Power className="h-4 w-4" />
              <span>
                {isAdvertising ? "Stop Broadcasting" : "Start Broadcasting"}
              </span>
            </button>
          </section>

          {/* 3-Column Metrics Ledger */}
          <section className="ledger-card grid grid-cols-3 divide-x divide-[var(--border)]">
            <div className="p-4">
              <p
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                Token Reads
              </p>
              <p className="font-mono-ledger text-2xl font-medium mt-1">
                {snapshot.readCount}
              </p>
            </div>

            <div className="p-4">
              <p
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                Backend Sync
              </p>
              <div className="flex items-center gap-1.5 mt-2">
                {snapshot.lastSyncOk === false ? (
                  <WifiOff
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--status-warn)" }}
                  />
                ) : (
                  <Wifi
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--status-active)" }}
                  />
                )}
                <span className="font-mono-ledger text-xs truncate">
                  {snapshot.lastSyncOk === false
                    ? "Offline"
                    : formatClock(snapshot.lastSyncAt)}
                </span>
              </div>
            </div>

            <div className="p-4">
              <p
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                Profile
              </p>
              <p className="text-sm font-medium capitalize mt-2">
                {profile.mode}
              </p>
            </div>
          </section>
        </div>

        {/* Right Side Panel (Desktop Live Feed & Quick Identity) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="ledger-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                Active Service UUID
              </span>
              <button
                type="button"
                onClick={() => copyValue("quick-uuid", profile.deviceUuid)}
                className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                style={{
                  color:
                    copiedKey === "quick-uuid"
                      ? "var(--status-active)"
                      : "var(--primary)",
                }}
              >
                {copiedKey === "quick-uuid" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "quick-uuid" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="font-mono-ledger text-xs break-all select-text">
              {profile.deviceUuid}
            </p>
          </section>

          <section className="ledger-card flex-1 flex flex-col min-h-[240px] max-h-[380px] overflow-hidden">
            <div
              className="px-4 py-2.5 border-b flex items-center justify-between"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface-muted)",
              }}
            >
              <span
                className="text-[10px] uppercase tracking-wider font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                Live Activity Stream
              </span>
              <span
                className="font-mono-ledger text-[10px]"
                style={{ color: "var(--ink-muted)" }}
              >
                {snapshot.logs.length} events
              </span>
            </div>
            <div className="p-3.5 overflow-y-auto flex-1 space-y-2 font-mono-ledger text-[11px] select-text">
              {snapshot.logs.length === 0 ? (
                <p style={{ color: "var(--ink-muted)" }}>
                  Waiting for BLE reads or remote commands...
                </p>
              ) : (
                [...snapshot.logs].reverse().map((entry, idx) => (
                  <div
                    key={`${entry.timestamp}-${idx}`}
                    className="flex items-start gap-2.5 leading-snug"
                  >
                    <span
                      className="shrink-0 opacity-70"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      {formatClock(entry.timestamp)}
                    </span>
                    <span
                      style={{
                        color:
                          entry.level === "error"
                            ? "var(--status-danger)"
                            : entry.level === "warn"
                              ? "var(--status-warn)"
                              : "var(--ink)",
                      }}
                    >
                      {entry.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  /* TAB 2: IDENTITY & GATT SPECIFICATION */
  if (tab === "identity") {
    return (
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 ledger-card divide-y divide-[var(--border)]">
          <div className="px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              GATT Identifiers &amp; Endpoint
            </h3>
          </div>
          {[
            {
              key: "device",
              label: "Device Primary Service UUID",
              value: profile.deviceUuid,
            },
            {
              key: "discovery",
              label: "Shared Discovery Service UUID",
              value: BEACON_DISCOVERY_SERVICE_UUID,
            },
            {
              key: "char",
              label: "Signed Token Characteristic UUID",
              value: BEACON_TOKEN_CHARACTERISTIC_UUID,
            },
            {
              key: "api",
              label: "AttendIQ API Endpoint",
              value: profile.apiBaseUrl,
            },
          ].map((row) => (
            <div
              key={row.key}
              className="px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p
                  className="text-[10px] uppercase tracking-wider font-medium"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {row.label}
                </p>
                <p className="font-mono-ledger text-xs mt-1 truncate select-text">
                  {row.value}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyValue(row.key, row.value)}
                className="p-1.5 rounded-md border shrink-0 transition-colors cursor-pointer"
                style={{
                  borderColor: "var(--border)",
                  color:
                    copiedKey === row.key
                      ? "var(--status-active)"
                      : "var(--ink-muted)",
                }}
                title="Copy"
              >
                {copiedKey === row.key ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ))}
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="ledger-card p-4 space-y-3">
            <p
              className="text-[10px] uppercase tracking-wider font-medium"
              style={{ color: "var(--ink-muted)" }}
            >
              Deployment Profile
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => onModeChange("personal", false)}
                className="rounded-lg border p-3 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor:
                    profile.mode === "personal"
                      ? "var(--primary-soft)"
                      : "var(--bg)",
                  borderColor:
                    profile.mode === "personal"
                      ? "var(--primary)"
                      : "var(--border)",
                }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Smartphone className="h-3.5 w-3.5" />
                  Personal Lecturer
                </div>
                <p
                  className="text-[11px] mt-1"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Manual start/stop per class session.
                </p>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onModeChange("classroom", true)}
                className="rounded-lg border p-3 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor:
                    profile.mode === "classroom"
                      ? "var(--primary-soft)"
                      : "var(--bg)",
                  borderColor:
                    profile.mode === "classroom"
                      ? "var(--primary)"
                      : "var(--border)",
                }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Laptop className="h-3.5 w-3.5" />
                  Dedicated Classroom
                </div>
                <p
                  className="text-[11px] mt-1"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Auto-starts broadcasting and minimizes to system tray.
                </p>
              </button>
            </div>
          </section>

          <section className="ledger-card p-4 space-y-2.5">
            <p
              className="text-[10px] uppercase tracking-wider font-medium"
              style={{ color: "var(--status-danger)" }}
            >
              Danger Zone
            </p>
            {confirmUnregister ? (
              <div className="space-y-2.5">
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  This stops broadcasting and wipes the locally stored signing
                  key and device profile.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirmUnregister(false);
                      onUnregister();
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: "var(--status-danger)",
                      color: "#fff",
                    }}
                  >
                    Confirm Unregister
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmUnregister(false)}
                    className="px-3 py-1.5 rounded-md text-xs border cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmUnregister(true)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer"
                style={{ color: "var(--status-danger)" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Unregister this device
              </button>
            )}
          </section>
        </div>
      </div>
    );
  }

  /* TAB 3: HARDWARE TELEMETRY & FULL LOG CONSOLE */
  return (
    <div className="w-full max-w-5xl mx-auto space-y-5 flex flex-col flex-1 min-h-0">
      <section className="ledger-card">
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              Bluetooth Adapter Diagnostics ({capabilities.platform})
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--ink-muted)" }}>
              {capabilities.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={onRecheckCaps}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
            style={{
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            Re-check
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
          {[
            {
              label: "Bluetooth LE Radio",
              ok: capabilities.bluetoothAvailable,
            },
            {
              label: "GATT Peripheral Role",
              ok: capabilities.peripheralRoleSupported,
            },
            {
              label: "OS Permissions",
              ok: capabilities.permissionsGranted,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="px-4 py-3 flex items-center justify-between text-xs"
            >
              <span>{item.label}</span>
              <span
                className="inline-flex items-center gap-1 font-mono-ledger text-[11px]"
                style={{
                  color: item.ok
                    ? "var(--status-active)"
                    : "var(--status-warn)",
                }}
              >
                {item.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {item.ok ? "OK" : "Unavailable"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="ledger-card flex-1 flex flex-col min-h-[260px] overflow-hidden">
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--surface-muted)",
          }}
        >
          <span
            className="text-[10px] uppercase tracking-wider font-medium"
            style={{ color: "var(--ink-muted)" }}
          >
            Full Activity Ledger
          </span>
          <span
            className="font-mono-ledger text-[10px]"
            style={{ color: "var(--ink-muted)" }}
          >
            {snapshot.logs.length} events
          </span>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-2 font-mono-ledger text-xs select-text">
          {snapshot.logs.length === 0 ? (
            <p style={{ color: "var(--ink-muted)" }}>
              No telemetry events recorded yet.
            </p>
          ) : (
            [...snapshot.logs].reverse().map((entry, idx) => (
              <div
                key={`${entry.timestamp}-${idx}`}
                className="flex items-start gap-3 leading-snug"
              >
                <span
                  className="shrink-0 opacity-70"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {formatClock(entry.timestamp)}
                </span>
                <span
                  style={{
                    color:
                      entry.level === "error"
                        ? "var(--status-danger)"
                        : entry.level === "warn"
                          ? "var(--status-warn)"
                          : "var(--ink)",
                  }}
                >
                  {entry.message}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
