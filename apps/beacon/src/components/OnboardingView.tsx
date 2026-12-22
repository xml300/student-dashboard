import { useState, type FormEvent } from "react";
import {
  BEACON_DISCOVERY_SERVICE_UUID,
  BEACON_TOKEN_CHARACTERISTIC_UUID,
  type BeaconMode,
} from "@attendiq/shared";
import {
  ArrowRight,
  Laptop,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";
import type { BleCapabilities, RegisterArgs } from "../lib/tauri";

interface OnboardingViewProps {
  capabilities: BleCapabilities;
  busy: boolean;
  onRegister: (args: RegisterArgs) => Promise<void>;
  onRecheckCaps: () => Promise<void>;
}

export function OnboardingView({
  capabilities,
  busy,
  onRegister,
  onRecheckCaps,
}: OnboardingViewProps) {
  const [apiBaseUrl, setApiBaseUrl] = useState("http://localhost:4000");
  const [username, setUsername] = useState("");
  const [serverName, setServerName] = useState("Hall-A Beacon");
  const [mode, setMode] = useState<BeaconMode>("personal");

  const hardwareReady =
    capabilities.bluetoothAvailable &&
    capabilities.peripheralRoleSupported &&
    capabilities.permissionsGranted;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onRegister({
      apiBaseUrl,
      username,
      serverName,
      mode,
      autoStartAdvertising: mode === "classroom",
    });
  };

  return (
    <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Context, Hardware Matrix & Protocol Spec */}
      <div className="lg:col-span-5 space-y-5">
        <div className="space-y-1.5">
          <p
            className="font-mono-ledger text-[11px] uppercase tracking-[0.14em]"
            style={{ color: "var(--brass)" }}
          >
            Hardware Provisioning
          </p>
          <h2 className="font-display text-3xl font-medium tracking-tight leading-tight">
            Pair Classroom Beacon
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--ink-muted)" }}
          >
            Register this machine as an authorized AttendIQ BLE GATT peripheral.
            A unique Service UUID and HMAC-SHA256 signing key will be stored in
            your OS credential vault.
          </p>
        </div>

        {/* Hardware Readiness Matrix */}
        <section className="ledger-card divide-y divide-[var(--border)]">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {hardwareReady ? (
                <ShieldCheck
                  className="h-4 w-4"
                  style={{ color: "var(--status-active)" }}
                />
              ) : (
                <AlertTriangle
                  className="h-4 w-4"
                  style={{ color: "var(--status-warn)" }}
                />
              )}
              <span className="text-xs font-semibold">
                {hardwareReady
                  ? "BLE Peripheral Ready"
                  : "Bluetooth Attention Required"}
              </span>
            </div>
            <button
              type="button"
              onClick={onRecheckCaps}
              disabled={busy}
              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
              style={{ color: "var(--primary)" }}
            >
              <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
              Re-check
            </button>
          </div>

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
          ].map((row) => (
            <div
              key={row.label}
              className="px-4 py-2.5 flex items-center justify-between text-xs"
            >
              <span style={{ color: "var(--ink-muted)" }}>{row.label}</span>
              <span
                className="inline-flex items-center gap-1 font-mono-ledger text-[11px]"
                style={{
                  color: row.ok
                    ? "var(--status-active)"
                    : "var(--status-warn)",
                }}
              >
                {row.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {row.ok ? "Ready" : "Check"}
              </span>
            </div>
          ))}

          <div
            className="px-4 py-2.5 text-[11px] leading-snug"
            style={{ color: "var(--ink-muted)" }}
          >
            {capabilities.detail}
          </div>
        </section>

        {/* GATT Protocol Summary (Desktop) */}
        <section className="hidden lg:block ledger-card p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            <Lock className="h-3.5 w-3.5" />
            <span>GATT Broadcast Specification</span>
          </div>
          <div className="space-y-1.5 font-mono-ledger text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: "var(--ink-muted)" }}>Discovery</span>
              <span className="truncate">{BEACON_DISCOVERY_SERVICE_UUID}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: "var(--ink-muted)" }}>Token Char</span>
              <span className="truncate">{BEACON_TOKEN_CHARACTERISTIC_UUID}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: "var(--ink-muted)" }}>Signing</span>
              <span>HMAC-SHA256 · 90s TTL</span>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 ledger-card p-6 space-y-5"
      >
        <div
          className="pb-3 border-b"
          style={{ borderColor: "var(--border)" }}
        >
          <h3 className="text-sm font-semibold">Device Registration</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--ink-muted)" }}>
            Connect to your institution&apos;s AttendIQ API to provision this
            beacon.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="api-url"
            className="block text-[11px] font-medium uppercase tracking-wider"
            style={{ color: "var(--ink-muted)" }}
          >
            AttendIQ Server URL
          </label>
          <input
            id="api-url"
            type="url"
            required
            value={apiBaseUrl}
            onChange={(e) => setApiBaseUrl(e.target.value)}
            placeholder="https://api.attendiq.edu"
            className="ledger-input font-mono-ledger text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="lecturer-user"
              className="block text-[11px] font-medium uppercase tracking-wider"
              style={{ color: "var(--ink-muted)" }}
            >
              Lecturer Username
            </label>
            <input
              id="lecturer-user"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="dr.adeyemi"
              className="ledger-input"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="beacon-name"
              className="block text-[11px] font-medium uppercase tracking-wider"
              style={{ color: "var(--ink-muted)" }}
            >
              Broadcast Name
            </label>
            <input
              id="beacon-name"
              type="text"
              required
              maxLength={20}
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="Hall-A Beacon"
              className="ledger-input"
            />
          </div>
        </div>

        <div className="space-y-2">
          <span
            className="block text-[11px] font-medium uppercase tracking-wider"
            style={{ color: "var(--ink-muted)" }}
          >
            Deployment Profile
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode("personal")}
              className="rounded-lg border p-3.5 text-left transition-all cursor-pointer"
              style={{
                backgroundColor:
                  mode === "personal" ? "var(--primary-soft)" : "var(--bg)",
                borderColor:
                  mode === "personal" ? "var(--primary)" : "var(--border)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Smartphone
                  className="h-4 w-4"
                  style={{
                    color:
                      mode === "personal"
                        ? "var(--primary)"
                        : "var(--ink-muted)",
                  }}
                />
                Personal Lecturer
              </div>
              <p
                className="text-[11px] mt-1.5 leading-relaxed"
                style={{ color: "var(--ink-muted)" }}
              >
                Manual start/stop for each lecture. Closes normally when you
                quit.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode("classroom")}
              className="rounded-lg border p-3.5 text-left transition-all cursor-pointer"
              style={{
                backgroundColor:
                  mode === "classroom" ? "var(--primary-soft)" : "var(--bg)",
                borderColor:
                  mode === "classroom" ? "var(--primary)" : "var(--border)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Laptop
                  className="h-4 w-4"
                  style={{
                    color:
                      mode === "classroom"
                        ? "var(--primary)"
                        : "var(--ink-muted)",
                  }}
                />
                Dedicated Classroom
              </div>
              <p
                className="text-[11px] mt-1.5 leading-relaxed"
                style={{ color: "var(--ink-muted)" }}
              >
                Auto-starts broadcasting on launch and minimizes to system tray
                on close.
              </p>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg py-3 px-4 text-sm font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-92 disabled:opacity-50 cursor-pointer"
          style={{
            backgroundColor: "var(--primary)",
            color: "var(--primary-fg)",
          }}
        >
          <span>
            {busy ? "Registering Device..." : "Register & Pair Beacon"}
          </span>
          {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
