import { useEffect, useState } from "react";
import type { BeaconMode } from "@attendiq/shared";
import {
  Radio,
  Sun,
  Moon,
  AlertCircle,
  Fingerprint,
  Activity,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import {
  beaconApi,
  isNativeTauri,
  type BeaconSnapshot,
  type RegisterArgs,
} from "./lib/tauri";
import { OnboardingView } from "./components/OnboardingView";
import { DashboardView, type DashboardTab } from "./components/DashboardView";

function getInitialTheme(): "light" | "dark" {
  const saved = localStorage.getItem("attendiq-beacon-theme");
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(getInitialTheme);
  const [tab, setTab] = useState<DashboardTab>("beacon");
  const [snapshot, setSnapshot] = useState<BeaconSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("attendiq-beacon-theme", theme);
  }, [theme]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    beaconApi
      .getSnapshot()
      .then(setSnapshot)
      .catch((e) => setErrorMsg(String(e)));

    beaconApi
      .subscribeState((snap) => setSnapshot(snap))
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
  }, []);

  const runAction = async (fn: () => Promise<BeaconSnapshot>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap = await fn();
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = (args: RegisterArgs) =>
    runAction(() => beaconApi.registerDevice(args));

  const handleToggleAdvertising = () => {
    if (!snapshot) return Promise.resolve();
    return runAction(() =>
      snapshot.state === "advertising"
        ? beaconApi.stopBeacon()
        : beaconApi.startBeacon()
    );
  };

  const handleRename = (newName: string) =>
    runAction(() => beaconApi.renameBeacon(newName));

  const handleModeChange = (mode: BeaconMode, autoStart: boolean) =>
    runAction(() => beaconApi.updateSettings(mode, autoStart));

  const handleRecheckCaps = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await beaconApi.checkCapabilities();
      const snap = await beaconApi.getSnapshot();
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUnregister = () => runAction(() => beaconApi.unregisterDevice());

  const isAdvertising = snapshot?.state === "advertising";
  const hardwareReady = Boolean(
    snapshot?.capabilities.bluetoothAvailable &&
      snapshot?.capabilities.peripheralRoleSupported &&
      snapshot?.capabilities.permissionsGranted
  );

  const topRuleColor = isAdvertising
    ? "var(--status-active)"
    : snapshot?.state === "error"
      ? "var(--status-danger)"
      : "var(--brass)";

  const navItems: { id: DashboardTab; label: string; icon: typeof Radio }[] = [
    { id: "beacon", label: "Transmitter", icon: Radio },
    { id: "identity", label: "Identity & GATT", icon: Fingerprint },
    { id: "telemetry", label: "Telemetry & Logs", icon: Activity },
  ];

  return (
    <div
      className="min-h-screen md:h-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: "var(--bg)", color: "var(--ink)" }}
    >
      {/* Civic 3px Top Status Rule */}
      <div
        className="h-[3px] w-full shrink-0 transition-colors duration-300"
        style={{ backgroundColor: topRuleColor }}
      />

      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* DESKTOP LEFT SIDEBAR RAIL (hidden on mobile < md) */}
        <aside
          className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col border-r"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          {/* Brand Lockup */}
          <div
            className="px-5 py-4 border-b flex items-center gap-3"
            style={{ borderColor: "var(--border)" }}
          >
            <div
              className="h-9 w-9 rounded-lg flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: isAdvertising
                  ? "var(--status-active-soft)"
                  : "var(--surface-muted)",
                borderColor: isAdvertising
                  ? "color-mix(in oklch, var(--status-active) 35%, transparent)"
                  : "var(--border-strong)",
                color: isAdvertising ? "var(--status-active)" : "var(--primary)",
              }}
            >
              <Radio className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-semibold tracking-tight leading-none">
                  AttendIQ
                </h1>
                <span
                  className="font-mono-ledger text-[9px] px-1.5 py-0.5 rounded border uppercase"
                  style={{
                    backgroundColor: "var(--surface-muted)",
                    borderColor: "var(--border)",
                    color: "var(--ink-muted)",
                  }}
                >
                  Beacon
                </span>
              </div>
              <p
                className="text-[11px] mt-1 capitalize truncate"
                style={{ color: "var(--ink-muted)" }}
              >
                {snapshot?.capabilities.platform ?? "native"} · GATT Server
              </p>
            </div>
          </div>

          {/* Sidebar Navigation or Provisioning Steps */}
          <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {snapshot?.profile ? (
              <>
                <p
                  className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-wider"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Workspace
                </p>
                {navItems.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? "var(--primary-soft)"
                          : "transparent",
                        color: active ? "var(--primary)" : "var(--ink-muted)",
                      }}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </>
            ) : (
              <div className="px-2.5 space-y-3">
                <p
                  className="text-[10px] font-medium uppercase tracking-wider"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Setup Checklist
                </p>
                {[
                  {
                    step: "01",
                    title: "Hardware Check",
                    desc: hardwareReady
                      ? "BLE Peripheral verified"
                      : "Verify Bluetooth adapter",
                    done: hardwareReady,
                  },
                  {
                    step: "02",
                    title: "Register Device",
                    desc: "Bind to lecturer account",
                    done: false,
                  },
                  {
                    step: "03",
                    title: "Start Broadcast",
                    desc: "Advertise classroom UUID",
                    done: false,
                  },
                ].map((item) => (
                  <div key={item.step} className="flex items-start gap-2.5">
                    <span
                      className="font-mono-ledger text-[10px] px-1.5 py-0.5 rounded border mt-0.5"
                      style={{
                        backgroundColor: item.done
                          ? "var(--status-active-soft)"
                          : "var(--surface-muted)",
                        borderColor: item.done
                          ? "color-mix(in oklch, var(--status-active) 35%, transparent)"
                          : "var(--border)",
                        color: item.done
                          ? "var(--status-active)"
                          : "var(--ink-muted)",
                      }}
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-xs font-medium">{item.title}</p>
                      <p
                        className="text-[11px]"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar Footer */}
          <div
            className="p-3 border-t space-y-2"
            style={{ borderColor: "var(--border)" }}
          >
            {!isNativeTauri() && (
              <div
                className="rounded-md border px-2.5 py-1.5 text-[10px] font-mono-ledger flex items-center justify-between"
                style={{
                  backgroundColor: "var(--brass-soft)",
                  borderColor:
                    "color-mix(in oklch, var(--brass) 35%, transparent)",
                  color: "var(--brass)",
                }}
              >
                <span>PREVIEW</span>
                <span>Simulated BLE</span>
              </div>
            )}

            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5 text-[11px]">
                {hardwareReady ? (
                  <ShieldCheck
                    className="h-3.5 w-3.5"
                    style={{ color: "var(--status-active)" }}
                  />
                ) : (
                  <AlertTriangle
                    className="h-3.5 w-3.5"
                    style={{ color: "var(--status-warn)" }}
                  />
                )}
                <span style={{ color: "var(--ink-muted)" }}>
                  {hardwareReady ? "Radio Ready" : "Check Radio"}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setTheme((t) => (t === "dark" ? "light" : "dark"))
                }
                title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                className="p-1.5 rounded-md border transition-colors cursor-pointer"
                style={{
                  backgroundColor: "var(--bg)",
                  borderColor: "var(--border)",
                  color: "var(--ink-muted)",
                }}
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </aside>

        {/* MOBILE HEADER (shown only < md) */}
        <header
          className="md:hidden px-4 py-3 border-b flex items-center justify-between shrink-0"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center border"
              style={{
                backgroundColor: "var(--surface-muted)",
                borderColor: "var(--border-strong)",
                color: "var(--primary)",
              }}
            >
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-none">
                AttendIQ Beacon
              </h1>
              <p
                className="text-[11px] mt-0.5 capitalize"
                style={{ color: "var(--ink-muted)" }}
              >
                {snapshot?.capabilities.platform ?? "native"} · GATT Server
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="p-2 rounded-lg border cursor-pointer"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--ink-muted)",
            }}
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </header>

        {/* MAIN WORKSPACE CONTENT */}
        <main className="flex-1 flex flex-col min-h-0 overflow-y-auto px-4 py-5 md:px-8 md:py-7 gap-5">
          {/* Mobile Segmented Tabs (shown only < md when registered) */}
          {snapshot?.profile && (
            <nav
              className="md:hidden grid grid-cols-3 p-1 rounded-lg border shrink-0"
              style={{
                backgroundColor: "var(--surface-muted)",
                borderColor: "var(--border)",
              }}
            >
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? "var(--surface)" : "transparent",
                      color: active ? "var(--ink)" : "var(--ink-muted)",
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{label.split(" ")[0]}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Error Callout */}
          {(errorMsg || snapshot?.lastError) && (
            <div
              className="w-full max-w-5xl mx-auto rounded-lg border px-4 py-3 text-xs flex items-start gap-2.5 shrink-0"
              style={{
                backgroundColor: "var(--status-danger-soft)",
                borderColor:
                  "color-mix(in oklch, var(--status-danger) 35%, transparent)",
                color: "var(--status-danger)",
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="leading-snug">
                {errorMsg ?? snapshot?.lastError}
              </span>
            </div>
          )}

          {!snapshot ? (
            <div
              className="flex-1 flex items-center justify-center text-xs font-mono-ledger"
              style={{ color: "var(--ink-muted)" }}
            >
              Initializing BLE subsystem...
            </div>
          ) : !snapshot.profile ? (
            <OnboardingView
              capabilities={snapshot.capabilities}
              busy={busy}
              onRegister={handleRegister}
              onRecheckCaps={handleRecheckCaps}
            />
          ) : (
            <DashboardView
              tab={tab}
              snapshot={snapshot}
              profile={snapshot.profile}
              busy={busy}
              onToggleAdvertising={handleToggleAdvertising}
              onRename={handleRename}
              onModeChange={handleModeChange}
              onRecheckCaps={handleRecheckCaps}
              onUnregister={handleUnregister}
            />
          )}
        </main>
      </div>
    </div>
  );
}
