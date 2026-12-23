import { useState, type FormEvent } from "react";
import { Radio, AlertTriangle, RefreshCw } from "lucide-react";
import type { BeaconProfile, BleCapabilities, RegisterArgs } from "../lib/tauri";
import { ToggleSwitch } from "./ToggleSwitch";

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
  const isAndroid = platform === "android";

  const [apiBaseUrl, setApiBaseUrl] = useState(
    initialProfile?.apiBaseUrl ?? "http://localhost:4000"
  );
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [serverName, setServerName] = useState(
    initialProfile?.serverName ??
      (isAndroid ? "Lecturer Phone" : "Room Beacon")
  );
  const [classroomMode, setClassroomMode] = useState(
    initialProfile?.mode === "classroom"
  );
  const [mobileBackgroundBroadcast, setMobileBackgroundBroadcast] = useState(
    initialProfile?.autoStartAdvertising ?? true
  );
  const isReconnecting = Boolean(initialProfile);

  const hardwareReady =
    capabilities.bluetoothAvailable &&
    capabilities.peripheralRoleSupported &&
    capabilities.permissionsGranted;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const isClassroom = !isAndroid && classroomMode;
    await onRegister({
      apiBaseUrl,
      username,
      serverName,
      mode: isClassroom ? "classroom" : "personal",
      autoStartAdvertising: isAndroid ? mobileBackgroundBroadcast : isClassroom,
    });
  };

  if (isAndroid) {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-surface text-on-surface safe-top safe-bottom overflow-y-auto">
        {/* Mobile Top Status Bar */}
        <header className="px-4 pt-5 pb-3 flex items-center justify-between shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant">
            <span
              className={`w-2 h-2 rounded-full ${
                hardwareReady ? "bg-secondary" : "bg-tertiary"
              }`}
            />
            <span className="text-xs font-medium text-on-surface-variant">
              {hardwareReady ? "Bluetooth Ready" : "Bluetooth Attention"}
            </span>
          </span>
          <span className="font-mono text-xs text-on-surface-variant">v0.1</span>
        </header>

        {/* Mobile Setup Form */}
        <main className="flex-1 flex flex-col justify-between px-4 pb-6 gap-6">
          <div className="flex flex-col gap-6 pt-2">
            {/* App Identity */}
            <div className="flex flex-col items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center">
                <Radio className="w-5 h-5 text-primary" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-semibold text-on-surface">
                  AttendIQ Beacon
                </h1>
                <p className="text-sm leading-5 text-on-surface-variant">
                  {isReconnecting
                    ? "Reconnect this phone using its saved credentials."
                    : "Connect this phone to broadcast classroom attendance via BLE."}
                </p>
              </div>
            </div>

            {!hardwareReady && (
              <div className="rounded-xl px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 bg-surface-container border border-outline-variant text-tertiary">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="leading-snug">{capabilities.detail}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void onRecheckCaps()}
                  disabled={busy}
                  className="inline-flex items-center gap-1 font-medium shrink-0 text-primary cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                  Retry
                </button>
              </div>
            )}

            <form
              id="mobile-connect-form"
              onSubmit={handleSubmit}
              className="flex flex-col gap-4"
            >
              <div className="rounded-2xl bg-surface-container border border-outline-variant p-4 flex flex-col gap-4">
                <label className="flex flex-col gap-1 w-full">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Server URL
                  </span>
                  <input
                    type="url"
                    required
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder="http://localhost:4000"
                    className="beacon-input font-mono-num text-[13px]"
                  />
                </label>

                <label className="flex flex-col gap-1 w-full">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Username
                  </span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. dr.adeyemi"
                    className="beacon-input"
                  />
                </label>

                <label className="flex flex-col gap-1 w-full">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Beacon Name
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    placeholder="e.g. Room Beacon"
                    className="beacon-input"
                  />
                </label>
              </div>

              {/* Background Broadcast Switch */}
              <div className="rounded-xl bg-surface-container border border-outline-variant px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[15px] leading-5 font-semibold text-on-surface">
                    Background broadcasting
                  </span>
                  <span className="text-[13px] leading-[18px] text-on-surface-variant">
                    Keep BLE active when screen locks
                  </span>
                </div>
                <ToggleSwitch
                  checked={mobileBackgroundBroadcast}
                  disabled={busy}
                  activeColor="live"
                  ariaLabel="Background broadcasting"
                  onChange={setMobileBackgroundBroadcast}
                />
              </div>
            </form>
          </div>

          {/* Bottom Thumb-Friendly Primary Action */}
          <div className="pt-2">
            <button
              type="submit"
              form="mobile-connect-form"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors duration-120 disabled:opacity-50 cursor-pointer text-sm font-semibold"
            >
              {busy
                ? isReconnecting
                  ? "Reconnecting..."
                  : "Connecting..."
                : isReconnecting
                  ? "Reconnect"
                  : "Connect"}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-surface text-on-surface">
      {/* Desktop Window Top Bar */}
      <header className="h-12 px-4 border-b border-outline-variant bg-surface-container-low flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Radio className="w-[18px] h-[18px] text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-on-surface">
            AttendIQ Beacon
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-high border border-outline-variant">
            <span
              className={`w-2 h-2 rounded-full ${
                hardwareReady ? "bg-secondary" : "bg-tertiary"
              }`}
            />
            <span className="text-xs font-medium text-on-surface-variant">
              {hardwareReady ? "BLE Adapter Ready" : "BLE Check Needed"}
            </span>
          </span>
        </div>
      </header>

      {/* Centered Desktop Setup Workspace */}
      <main className="flex-1 flex items-center justify-center p-6 overflow-y-auto">
        <div className="w-full max-w-md flex flex-col gap-6">
          {/* App Identity Header */}
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <Radio className="w-6 h-6 text-primary" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-2xl leading-[30px] tracking-[-0.2px] font-semibold text-on-surface">
                AttendIQ Beacon
              </h1>
              <p className="text-sm leading-5 text-on-surface-variant">
                {isReconnecting
                  ? "Reconnect this computer using its saved credentials."
                  : "Connect this computer to broadcast classroom attendance."}
              </p>
            </div>
          </div>

          {!hardwareReady && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 bg-surface-container border border-outline-variant text-tertiary">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{capabilities.detail}</span>
              </div>
              <button
                type="button"
                onClick={() => void onRecheckCaps()}
                disabled={busy}
                className="inline-flex items-center gap-1 font-medium shrink-0 text-primary cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                Retry
              </button>
            </div>
          )}

          {/* Connection Form Card */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-surface-container border border-outline-variant p-6 flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1 w-full">
              <span className="text-xs font-medium text-on-surface-variant">
                Server URL
              </span>
              <input
                type="url"
                required
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                placeholder="http://localhost:4000"
                className="beacon-input font-mono-num text-[13px]"
              />
            </label>

            <label className="flex flex-col gap-1 w-full">
              <span className="text-xs font-medium text-on-surface-variant">
                Username
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. dr.adeyemi"
                className="beacon-input"
                autoFocus
              />
            </label>

            <label className="flex flex-col gap-1 w-full">
              <span className="text-xs font-medium text-on-surface-variant">
                Beacon Name
              </span>
              <input
                type="text"
                required
                maxLength={20}
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                placeholder="e.g. Room Beacon"
                className="beacon-input"
              />
            </label>

            {/* System Tray Checkbox */}
            <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={classroomMode}
                onChange={(e) => setClassroomMode(e.target.checked)}
                className="w-4 h-4 rounded bg-surface-container-lowest border border-outline accent-primary cursor-pointer"
              />
              <span className="text-[13px] leading-[18px] text-on-surface-variant">
                Auto-start &amp; keep running in system tray
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-120 disabled:opacity-50 cursor-pointer text-sm font-semibold"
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

          {/* Subtle Desktop Hardware Note */}
          <p className="text-[13px] text-on-surface-variant text-center">
            Native BLE Desktop Utility · v0.1.0
          </p>
        </div>
      </main>
    </div>
  );
}
