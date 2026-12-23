import { useState } from "react";
import type { BeaconMode } from "@attendiq/shared";
import {
  ArrowLeft,
  Copy,
  Check,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Unplug,
} from "lucide-react";
import type { BeaconProfile, BeaconSnapshot } from "../lib/tauri";
import { ToggleSwitch } from "./ToggleSwitch";

export type ThemePreference = "system" | "light" | "dark";

interface SettingsViewProps {
  platform: "android" | "desktop";
  snapshot: BeaconSnapshot;
  profile: BeaconProfile;
  themePref: ThemePreference;
  busy: boolean;
  onThemeChange: (pref: ThemePreference) => void;
  onModeChange: (mode: BeaconMode, autoStart: boolean) => Promise<void>;
  onRecheckCaps: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onClose: () => void;
}

function formatClock(unixSec: number): string {
  return new Date(unixSec * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SettingsView({
  platform,
  snapshot,
  profile,
  themePref,
  busy,
  onThemeChange,
  onModeChange,
  onRecheckCaps,
  onDisconnect,
  onClose,
}: SettingsViewProps) {
  const [diagOpen, setDiagOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const isAndroid = platform === "android";
  const isClassroom = profile.mode === "classroom";
  const { capabilities } = snapshot;

  const copyUuid = async () => {
    await navigator.clipboard.writeText(profile.deviceUuid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 safe-top safe-bottom">
      {/* Top Bar */}
      <header
        className={`shrink-0 flex items-center gap-2 border-b ${
          isAndroid ? "px-3 h-14" : "px-3 h-12"
        }`}
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className={`native-btn-icon ${isAndroid ? "h-10 w-10" : "h-8 w-8"}`}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-sm font-semibold">Settings</h1>
      </header>

      {/* Settings List */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* Account / Server Info */}
        <section className="native-card divide-y divide-[var(--border)]">
          <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <span style={{ color: "var(--ink-secondary)" }}>Account</span>
            <span className="font-medium truncate">{profile.username}</span>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <span style={{ color: "var(--ink-secondary)" }}>Server</span>
            <span className="font-mono-num truncate select-text">
              {profile.apiBaseUrl}
            </span>
          </div>
        </section>

        {/* Desktop-only Behavior */}
        {!isAndroid && (
          <section className="native-card px-4 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium">Classroom PC mode</p>
              <p
                className="text-[11px] mt-0.5"
                style={{ color: "var(--ink-secondary)" }}
              >
                Auto-start broadcasting and minimize to system tray on close.
              </p>
            </div>
            <ToggleSwitch
              size="sm"
              checked={isClassroom}
              disabled={busy}
              ariaLabel="Classroom PC mode"
              onChange={(next) => {
                void onModeChange(next ? "classroom" : "personal", next);
              }}
            />
          </section>
        )}

        {/* Appearance */}
        <section className="native-card px-4 py-3 flex items-center justify-between gap-3">
          <span className="text-xs font-medium">Appearance</span>
          <div
            className="inline-flex rounded-md p-0.5 text-[11px] font-medium"
            style={{ backgroundColor: "var(--surface-subtle)" }}
          >
            {(["system", "light", "dark"] as const).map((opt) => {
              const active = themePref === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onThemeChange(opt)}
                  className="px-2.5 py-1 rounded capitalize transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--surface)" : "transparent",
                    color: active ? "var(--ink)" : "var(--ink-secondary)",
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </section>

        {/* Collapsible Diagnostics */}
        <section className="native-card overflow-hidden">
          <button
            type="button"
            onClick={() => setDiagOpen((o) => !o)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium cursor-pointer hover:bg-[var(--surface-hover)] transition-colors"
          >
            <span>Diagnostics</span>
            {diagOpen ? (
              <ChevronDown
                className="h-4 w-4"
                style={{ color: "var(--ink-tertiary)" }}
              />
            ) : (
              <ChevronRight
                className="h-4 w-4"
                style={{ color: "var(--ink-tertiary)" }}
              />
            )}
          </button>

          {diagOpen && (
            <div
              className="border-t divide-y divide-[var(--border)] text-xs"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className="text-[11px]"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Device UUID
                  </p>
                  <p className="font-mono-num text-[11px] truncate select-text mt-0.5">
                    {profile.deviceUuid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyUuid()}
                  className="native-btn-icon h-7 w-7 shrink-0"
                  title="Copy UUID"
                >
                  {copied ? (
                    <Check
                      className="h-3.5 w-3.5"
                      style={{ color: "var(--live)" }}
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <div className="px-4 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span style={{ color: "var(--ink-secondary)" }}>
                    Bluetooth ({capabilities.platform})
                  </span>
                  <button
                    type="button"
                    onClick={() => void onRecheckCaps()}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                    style={{ color: "var(--accent)" }}
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${busy ? "animate-spin" : ""}`}
                    />
                    Re-check
                  </button>
                </div>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--ink-tertiary)" }}
                >
                  {capabilities.detail}
                </p>
              </div>

              <div className="px-4 py-2.5 space-y-1.5">
                <span
                  className="text-[11px]"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Logs ({snapshot.logs.length})
                </span>
                <div
                  className="max-h-36 overflow-y-auto rounded p-2 font-mono-num text-[11px] space-y-1 select-text"
                  style={{ backgroundColor: "var(--surface-subtle)" }}
                >
                  {snapshot.logs.length === 0 ? (
                    <span style={{ color: "var(--ink-tertiary)" }}>
                      No logs yet.
                    </span>
                  ) : (
                    [...snapshot.logs].reverse().map((entry, i) => (
                      <div key={`${entry.timestamp}-${i}`} className="flex gap-2">
                        <span
                          className="shrink-0"
                          style={{ color: "var(--ink-tertiary)" }}
                        >
                          {formatClock(entry.timestamp)}
                        </span>
                        <span
                          style={{
                            color:
                              entry.level === "error"
                                ? "var(--danger)"
                                : entry.level === "warn"
                                  ? "var(--warn)"
                                  : "var(--ink)",
                          }}
                        >
                          {entry.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Disconnect */}
        <section className="native-card px-4 py-3">
          {confirmDisconnect ? (
            <div className="space-y-2.5">
              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                Disconnect this device from the server? Local credentials will
                be kept so you can reconnect without creating a duplicate
                device.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmDisconnect(false);
                    void onDisconnect();
                  }}
                  className="px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: "var(--danger)", color: "#fff" }}
                >
                  Disconnect
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(false)}
                  className="px-3 py-1.5 rounded-md text-xs border cursor-pointer"
                  style={{ borderColor: "var(--border-strong)" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDisconnect(true)}
              className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
              style={{ color: "var(--danger)" }}
            >
              <Unplug className="h-3.5 w-3.5" />
              Disconnect device
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
