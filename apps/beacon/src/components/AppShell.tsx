import type { ReactNode } from "react";
import { Radio, BluetoothSearching, Settings } from "lucide-react";
import type { BeaconProfile } from "../lib/tauri";

export type BeaconView = "main" | "settings";

interface AppShellProps {
  platform: "android" | "desktop";
  view: BeaconView;
  profile: BeaconProfile;
  isAdvertising: boolean;
  onNavigate: (view: BeaconView) => void;
  children: ReactNode;
}

export function AppShell({
  platform,
  view,
  profile,
  isAdvertising,
  onNavigate,
  children,
}: AppShellProps) {
  const isAndroid = platform === "android";

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-surface text-on-surface">
      {/* Desktop Left Sidebar */}
      {!isAndroid && (
        <aside className="hidden md:flex w-64 shrink-0 border-r border-outline-variant bg-surface-container-low flex-col justify-between p-4">
          <div className="flex flex-col gap-6">
            {/* App Identity */}
            <div className="flex items-center gap-3 px-2 py-1">
              <div className="w-9 h-9 rounded-lg bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
                <Radio className="w-[18px] h-[18px] text-primary" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[15px] leading-5 font-semibold text-on-surface truncate">
                  AttendIQ Beacon
                </span>
                <span className="font-mono text-xs leading-4 text-on-surface-variant">
                  Desktop Utility
                </span>
              </div>
            </div>

            {/* Primary Navigation */}
            <nav aria-label="Primary" className="flex flex-col gap-1">
              <button
                type="button"
                aria-current={view === "main" ? "page" : undefined}
                onClick={() => onNavigate("main")}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors duration-120 cursor-pointer ${
                  view === "main"
                    ? "bg-surface-container-high text-on-surface border border-outline-variant"
                    : "border border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <BluetoothSearching
                  className={`w-[18px] h-[18px] shrink-0 ${
                    view === "main"
                      ? isAdvertising
                        ? "text-secondary"
                        : "text-primary"
                      : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold truncate">
                  {profile.serverName || "Room Beacon"}
                </span>
              </button>

              <button
                type="button"
                aria-current={view === "settings" ? "page" : undefined}
                onClick={() => onNavigate("settings")}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors duration-120 cursor-pointer ${
                  view === "settings"
                    ? "bg-surface-container-high text-on-surface border border-outline-variant"
                    : "border border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <Settings
                  className={`w-[18px] h-[18px] shrink-0 ${
                    view === "settings" ? "text-primary" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold">Settings</span>
              </button>
            </nav>
          </div>

          {/* Connected Account & Server Footer */}
          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-on-surface truncate">
                {profile.username}
              </span>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isAdvertising ? "bg-secondary live-dot" : "bg-secondary"
                }`}
                title="Connected"
              />
            </div>
            <span className="font-mono text-xs text-on-surface-variant truncate">
              {profile.apiBaseUrl}
            </span>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {children}
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary"
        className={`${
          isAndroid ? "grid" : "grid md:hidden"
        } shrink-0 h-16 bg-surface-container-low border-t border-outline-variant grid-cols-2 safe-bottom`}
      >
        <button
          type="button"
          aria-current={view === "main" ? "page" : undefined}
          onClick={() => onNavigate("main")}
          className={`flex flex-col items-center justify-center gap-1 transition-colors duration-120 cursor-pointer ${
            view === "main"
              ? isAdvertising
                ? "text-secondary"
                : "text-primary"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <BluetoothSearching className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-xs font-medium">Beacon</span>
        </button>

        <button
          type="button"
          aria-current={view === "settings" ? "page" : undefined}
          onClick={() => onNavigate("settings")}
          className={`flex flex-col items-center justify-center gap-1 transition-colors duration-120 cursor-pointer ${
            view === "settings"
              ? "text-primary"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="text-xs font-medium">Settings</span>
        </button>
      </nav>
    </div>
  );
}
