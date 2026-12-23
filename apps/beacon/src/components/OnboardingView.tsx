import { useState, type FormEvent } from "react";
import { Radio, AlertTriangle, RefreshCw } from "lucide-react";
import type { BeaconProfile, BleCapabilities, RegisterArgs } from "../lib/tauri";

interface OnboardingViewProps {
  platform: "android" | "desktop";
  capabilities: BleCapabilities;
  initialProfile: BeaconProfile | null;
  busy: boolean;
  onRegister: (args: RegisterArgs) => Promise<void>;
  onRecheckCaps: () => Promise<void>;
}

export function OnboardingView({
  platform,
  capabilities,
  initialProfile,
  busy,
  onRegister,
  onRecheckCaps,
}: OnboardingViewProps) {
  const [apiBaseUrl, setApiBaseUrl] = useState(
    initialProfile?.apiBaseUrl ?? "http://localhost:4000"
  );
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [serverName, setServerName] = useState(
    initialProfile?.serverName ??
      (platform === "android" ? "Lecturer Phone" : "Room Beacon")
  );
  const [classroomMode, setClassroomMode] = useState(
    initialProfile?.mode === "classroom"
  );
  const isReconnecting = Boolean(initialProfile);

  const hardwareReady =
    capabilities.bluetoothAvailable &&
    capabilities.peripheralRoleSupported &&
    capabilities.permissionsGranted;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const isClassroom = platform === "desktop" && classroomMode;
    await onRegister({
      apiBaseUrl,
      username,
      serverName,
      mode: isClassroom ? "classroom" : "personal",
      autoStartAdvertising: isClassroom,
    });
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-5 safe-top safe-bottom overflow-y-auto">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight leading-tight">
              AttendIQ Beacon
            </h1>
            <p
              className="text-xs mt-0.5"
              style={{ color: "var(--ink-secondary)" }}
            >
              {isReconnecting
                ? "Reconnect this device using its saved credentials."
                : "Connect this device to broadcast attendance."}
            </p>
          </div>
        </div>

        {!hardwareReady && (
          <div
            className="rounded-lg px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
            style={{
              backgroundColor: "var(--warn-soft)",
              color: "var(--warn)",
            }}
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{capabilities.detail}</span>
            </div>
            <button
              type="button"
              onClick={onRecheckCaps}
              disabled={busy}
              className="inline-flex items-center gap-1 font-medium shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              Retry
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="native-card p-4 space-y-3.5">
          <div className="space-y-1">
            <label
              htmlFor="api-url"
              className="block text-xs font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              Server URL
            </label>
            <input
              id="api-url"
              type="url"
              required
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="https://api.attendiq.edu"
              className="native-input font-mono-num"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="lecturer-user"
              className="block text-xs font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              Username
            </label>
            <input
              id="lecturer-user"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="dr.adeyemi"
              className="native-input"
              autoFocus
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="beacon-name"
              className="block text-xs font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              Beacon Name
            </label>
            <input
              id="beacon-name"
              type="text"
              required
              maxLength={20}
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="Hall-A Beacon"
              className="native-input"
            />
          </div>

          {platform === "desktop" && (
            <label className="flex items-center gap-2.5 pt-1 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={classroomMode}
                onChange={(e) => setClassroomMode(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
              />
              <span style={{ color: "var(--ink-secondary)" }}>
                Auto-start &amp; keep running in system tray
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-medium transition-opacity hover:opacity-92 disabled:opacity-50 cursor-pointer mt-1"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-fg)",
              borderRadius:
                platform === "android"
                  ? "var(--radius-pill)"
                  : "var(--radius-control)",
            }}
          >
            {busy
              ? isReconnecting
                ? "Reconnecting..."
                : "Connecting..."
              : isReconnecting
                ? "Reconnect"
                : "Connect"}
          </button>
        </form>
      </div>
    </div>
  );
}
