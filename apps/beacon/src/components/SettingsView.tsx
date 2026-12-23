import { useState } from "react";
import type { BeaconMode } from "@attendiq/shared";
import {
  Copy,
  Check,
  RefreshCw,
  ChevronUp,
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
}

function formatClock(unixSec: number): string {
  return new Date(unixSec * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatPlatformLabel(raw: string, isAndroid: boolean): string {
  if (isAndroid) return "Mobile BLE";
  if (!raw) return "Desktop";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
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
}: SettingsViewProps) {
  const [diagOpen, setDiagOpen] = useState(true);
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
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Mobile Sticky Top App Bar */}
      <header
        className={`${
          isAndroid ? "flex" : "flex md:hidden"
        } shrink-0 px-4 py-3 bg-surface-container-low border-b border-outline-variant items-center justify-between safe-top`}
      >
        <h1 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-semibold text-on-surface">
          Settings
        </h1>
      </header>

      {/* Scrollable Settings Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div
          className={`w-full flex flex-col ${
            isAndroid
              ? "p-4 gap-4"
              : "p-4 md:p-6 gap-4 md:gap-6 max-w-4xl"
          }`}
        >
          {/* Desktop Top Header */}
          {!isAndroid && (
            <header className="hidden md:flex items-center justify-between">
              <h1 className="font-headline text-2xl leading-[30px] tracking-[-0.2px] font-semibold text-on-surface">
                Settings
              </h1>
            </header>
          )}

          {/* Account & Server Group */}
          <section className="rounded-xl bg-surface-container border border-outline-variant divide-y divide-outline-variant">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-on-surface-variant">Account</span>
              <span className="text-[15px] leading-5 font-semibold text-on-surface truncate">
                {profile.username}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-on-surface-variant">Server</span>
              <span className="font-mono text-[13px] text-on-surface truncate select-text">
                {profile.apiBaseUrl}
              </span>
            </div>
          </section>

          {/* Platform Behavior Toggle */}
          {isAndroid ? (
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[15px] leading-5 font-semibold text-on-surface">
                  Background beacon
                </span>
                <span
                  id="mobile-toggle-desc"
                  className="text-[13px] leading-[18px] text-on-surface-variant"
                >
                  Keep broadcasting BLE when app is minimized.
                </span>
              </div>
              <ToggleSwitch
                checked={profile.autoStartAdvertising}
                disabled={busy}
                activeColor="live"
                ariaLabel="Background beacon"
                ariaDescribedBy="mobile-toggle-desc"
                onChange={(next) => {
                  void onModeChange(profile.mode, next);
                }}
              />
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-surface-container border border-outline-variant">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[15px] leading-5 font-semibold text-on-surface">
                  Classroom PC mode
                </span>
                <span
                  id="desktop-toggle-desc"
                  className="text-[13px] leading-[18px] text-on-surface-variant"
                >
                  Auto-start broadcasting and minimize to system tray on close.
                </span>
              </div>
              <ToggleSwitch
                checked={isClassroom}
                disabled={busy}
                activeColor="accent"
                ariaLabel="Classroom PC mode"
                ariaDescribedBy="desktop-toggle-desc"
                onChange={(next) => {
                  void onModeChange(next ? "classroom" : "personal", next);
                }}
              />
            </div>
          )}

          {/* Appearance */}
          <section
            className={`rounded-xl bg-surface-container border border-outline-variant ${
              isAndroid
                ? "p-4 flex flex-col gap-3"
                : "p-4 md:px-4 md:py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4"
            }`}
          >
            <span className="text-[15px] leading-5 font-semibold text-on-surface">
              Appearance
            </span>
            <div
              role="group"
              aria-label="Appearance theme"
              className={`rounded-lg bg-surface-container-low border border-outline-variant p-1 gap-1 ${
                isAndroid
                  ? "grid grid-cols-3"
                  : "grid grid-cols-3 md:inline-flex"
              }`}
            >
              {(["system", "light", "dark"] as const).map((opt) => {
                const active = themePref === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onThemeChange(opt)}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize text-center transition-colors duration-120 cursor-pointer ${
                      active
                        ? "bg-surface-container-highest text-on-surface"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Diagnostics Section */}
          <section className="rounded-xl bg-surface-container border border-outline-variant divide-y divide-outline-variant overflow-hidden">
            <button
              type="button"
              onClick={() => setDiagOpen((o) => !o)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-surface-container-high transition-colors duration-120 cursor-pointer"
            >
              <h2 className="text-[15px] leading-5 font-semibold text-on-surface">
                Diagnostics
              </h2>
              {diagOpen ? (
                <ChevronUp
                  className="w-[18px] h-[18px] text-on-surface-variant"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="w-[18px] h-[18px] text-on-surface-variant"
                  aria-hidden="true"
                />
              )}
            </button>

            {diagOpen && (
              <>
                {/* Device UUID */}
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Device UUID
                    </span>
                    <span className="font-mono text-[13px] text-on-surface break-all select-text">
                      {profile.deviceUuid}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyUuid()}
                    aria-label="Copy Device UUID"
                    title="Copy Device UUID"
                    className="beacon-icon-btn shrink-0"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-secondary" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Bluetooth Status */}
                <div className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="text-[15px] leading-5 font-semibold text-on-surface">
                      Bluetooth ({formatPlatformLabel(capabilities.platform, isAndroid)})
                    </span>
                    <span className="text-[13px] leading-[18px] text-on-surface-variant">
                      {capabilities.detail}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRecheckCaps()}
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-primary hover:bg-surface-container-highest transition-colors duration-120 disabled:opacity-50 shrink-0 cursor-pointer text-xs font-medium"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>Re-check</span>
                  </button>
                </div>

                {/* Logs */}
                <div className="p-4 flex flex-col gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Logs ({snapshot.logs.length})
                  </span>
                  <div className="max-h-48 overflow-y-auto rounded-lg bg-surface-container-lowest border border-outline-variant p-3 flex flex-col gap-1.5 font-mono text-xs tabular-nums select-text">
                    {snapshot.logs.length === 0 ? (
                      <span className="text-on-surface-variant">
                        No logs yet.
                      </span>
                    ) : (
                      [...snapshot.logs].reverse().map((entry, i) => (
                        <div
                          key={`${entry.timestamp}-${i}`}
                          className={
                            isAndroid
                              ? "flex flex-col"
                              : "flex flex-col md:flex-row md:gap-3"
                          }
                        >
                          <span className="text-on-surface-variant shrink-0">
                            {formatClock(entry.timestamp)}
                          </span>
                          <span
                            className={
                              entry.level === "error"
                                ? "text-error"
                                : entry.level === "warn"
                                  ? "text-tertiary"
                                  : "text-on-surface"
                            }
                          >
                            {entry.message}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Destructive Action */}
          <div>
            {confirmDisconnect ? (
              <div className="rounded-xl bg-surface-container border border-outline-variant p-4 space-y-3">
                <p className="text-[13px] leading-[18px] text-on-surface-variant">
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
                    className="px-4 py-2 rounded-lg bg-error text-on-error text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    Disconnect
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnect(false)}
                    className="px-4 py-2 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface text-xs font-medium hover:bg-surface-container-highest cursor-pointer"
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
                className={`w-full inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-container border border-outline-variant text-error hover:bg-error-container hover:text-on-error-container transition-colors duration-120 disabled:opacity-50 cursor-pointer text-sm font-semibold ${
                  isAndroid ? "justify-center" : "justify-center md:justify-start"
                }`}
              >
                <Unplug className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>Disconnect device</span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
