import { useEffect, useState, type FormEvent } from "react";
import {
  BEACON_DISCOVERY_SERVICE_UUID,
  type BeaconMode,
} from "@attendiq/shared";
import {
  Radio,
  Power,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Pencil,
  Terminal,
  Trash2,
  Laptop,
  Smartphone,
} from "lucide-react";
import { beaconApi, type BeaconSnapshot } from "./lib/tauri";

function formatTime(unixSec: number | null): string {
  if (!unixSec) return "Never";
  return new Date(unixSec * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function App() {
  const [snapshot, setSnapshot] = useState<BeaconSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Onboarding form state
  const [apiBaseUrl, setApiBaseUrl] = useState("http://localhost:4000");
  const [username, setUsername] = useState("");
  const [serverName, setServerName] = useState("Hall-A Beacon");
  const [mode, setMode] = useState<BeaconMode>("personal");
  const [autoStart, setAutoStart] = useState(false);

  // Dashboard interactive state
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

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

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap = await beaconApi.registerDevice({
        apiBaseUrl,
        username,
        serverName,
        mode,
        autoStartAdvertising: mode === "classroom" ? true : autoStart,
      });
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdvertising = async () => {
    if (!snapshot) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap =
        snapshot.state === "advertising"
          ? await beaconApi.stopBeacon()
          : await beaconApi.startBeacon();
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap = await beaconApi.renameBeacon(draftName.trim());
      setSnapshot(snap);
      setEditingName(false);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleModeChange = async (nextMode: BeaconMode, nextAuto: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap = await beaconApi.updateSettings(nextMode, nextAuto);
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRecheckCaps = async () => {
    setBusy(true);
    try {
      await beaconApi.checkCapabilities();
      const snap = await beaconApi.getSnapshot();
      setSnapshot(snap);
    } finally {
      setBusy(false);
    }
  };

  const handleUnregister = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const snap = await beaconApi.unregisterDevice();
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusy(false);
    }
  };

  const copyUuid = async (uuid: string) => {
    await navigator.clipboard.writeText(uuid);
    setCopiedUuid(true);
    setTimeout(() => setCopiedUuid(false), 1500);
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-slate-400 text-sm">
        Initializing AttendIQ Beacon...
      </div>
    );
  }

  const { capabilities, profile } = snapshot;
  const isAdvertising = snapshot.state === "advertising";
  const hardwareReady =
    capabilities.bluetoothAvailable &&
    capabilities.peripheralRoleSupported &&
    capabilities.permissionsGranted;

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto p-4 gap-4">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2.5">
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center border ${
              isAdvertising
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            <Radio className={`h-5 w-5 ${isAdvertising ? "animate-pulse" : ""}`} />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-100">
              AttendIQ Beacon
            </h1>
            <p className="text-xs text-slate-400 capitalize">
              {capabilities.platform} BLE GATT Server
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRecheckCaps}
          disabled={busy}
          title="Re-check Bluetooth hardware & permissions"
          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        </button>
      </header>

      {/* Hardware Diagnostic Banner */}
      <div
        className={`rounded-xl border p-3 text-xs flex items-start gap-2.5 ${
          hardwareReady
            ? "bg-emerald-950/30 border-emerald-800/50 text-emerald-200"
            : "bg-amber-950/30 border-amber-800/50 text-amber-200"
        }`}
      >
        {hardwareReady ? (
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
        )}
        <div className="min-w-0">
          <p className="font-medium">
            {hardwareReady ? "BLE Peripheral Ready" : "Bluetooth Attention Required"}
          </p>
          <p className="opacity-80 mt-0.5">{capabilities.detail}</p>
        </div>
      </div>

      {(errorMsg || snapshot.lastError) && (
        <div className="rounded-xl border border-rose-800/60 bg-rose-950/40 p-3 text-xs text-rose-200">
          {errorMsg ?? snapshot.lastError}
        </div>
      )}

      {/* Onboarding View */}
      {!profile ? (
        <form
          onSubmit={handleRegister}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Register Classroom Beacon
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Link this device to a lecturer account to generate its unique BLE
              Service UUID and signing key.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">
              AttendIQ API URL
            </span>
            <input
              type="url"
              required
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="https://api.attendiq.edu"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">
              Lecturer Username
            </span>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. dr.adeyemi"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">
              Beacon Broadcast Name
            </span>
            <input
              type="text"
              required
              maxLength={20}
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="Hall-A Beacon"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              Deployment Mode
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("personal");
                  setAutoStart(false);
                }}
                className={`rounded-xl border p-2.5 text-left transition ${
                  mode === "personal"
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-200"
                    : "border-slate-800 bg-slate-950 text-slate-400"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Smartphone className="h-3.5 w-3.5" />
                  Personal
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  Manual start/stop per class
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("classroom");
                  setAutoStart(true);
                }}
                className={`rounded-xl border p-2.5 text-left transition ${
                  mode === "classroom"
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-200"
                    : "border-slate-800 bg-slate-950 text-slate-400"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Laptop className="h-3.5 w-3.5" />
                  Classroom
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  Auto-start & minimize to tray
                </p>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm transition disabled:opacity-50"
          >
            {busy ? "Registering..." : "Register & Pair Beacon"}
          </button>
        </form>
      ) : (
        /* Registered Beacon Dashboard */
        <div className="space-y-4">
          {/* Main Broadcast Control Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col items-center text-center gap-4">
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium border border-slate-800 bg-slate-950">
              <span
                className={`h-2 w-2 rounded-full ${
                  isAdvertising
                    ? "bg-emerald-400 animate-ping"
                    : snapshot.state === "error"
                      ? "bg-rose-400"
                      : "bg-slate-500"
                }`}
              />
              <span className="uppercase tracking-wider text-[11px] text-slate-300">
                {snapshot.state}
              </span>
            </div>

            {editingName ? (
              <form onSubmit={handleRename} className="flex items-center gap-2 w-full">
                <input
                  type="text"
                  maxLength={20}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm text-slate-100"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-100">
                  {profile.serverName}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(profile.serverName);
                    setEditingName(true);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                  title="Rename beacon"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleAdvertising}
              disabled={busy}
              className={`w-full rounded-xl py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 ${
                isAdvertising
                  ? "bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25"
                  : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
              }`}
            >
              <Power className="h-4 w-4" />
              {isAdvertising ? "Stop Broadcasting" : "Start Broadcasting"}
            </button>

            <div className="grid grid-cols-2 gap-3 w-full pt-2 border-t border-slate-800/80 text-left">
              <div className="rounded-xl bg-slate-950/70 p-2.5 border border-slate-800/60">
                <p className="text-[11px] text-slate-400">Token Reads</p>
                <p className="text-lg font-semibold text-slate-100 tabular-nums">
                  {snapshot.readCount}
                </p>
              </div>
              <div className="rounded-xl bg-slate-950/70 p-2.5 border border-slate-800/60">
                <p className="text-[11px] text-slate-400">Backend Sync</p>
                <p className="text-xs font-medium text-slate-200 mt-1">
                  {snapshot.lastSyncOk === false
                    ? "Offline"
                    : formatTime(snapshot.lastSyncAt)}
                </p>
              </div>
            </div>
          </div>

          {/* Device Identity & Mode Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Device UUID</span>
              <button
                type="button"
                onClick={() => copyUuid(profile.deviceUuid)}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-200 hover:text-emerald-300"
              >
                <span className="truncate max-w-[190px]">
                  {profile.deviceUuid}
                </span>
                {copiedUuid ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Discovery UUID</span>
              <span className="font-mono text-[11px] text-slate-400 truncate max-w-[200px]">
                {BEACON_DISCOVERY_SERVICE_UUID}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Lecturer</span>
              <span className="text-slate-200">{profile.username}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <span className="text-slate-300 font-medium">Mode</span>
              <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                {(["personal", "classroom"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleModeChange(m, m === "classroom" ? true : false)
                    }
                    className={`px-2.5 py-1 rounded-md capitalize text-[11px] font-medium transition ${
                      profile.mode === m
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Logs Drawer & Unregister */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowLogs((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
            >
              <Terminal className="h-3.5 w-3.5" />
              {showLogs ? "Hide Activity Logs" : `Activity Logs (${snapshot.logs.length})`}
            </button>

            <button
              type="button"
              onClick={handleUnregister}
              disabled={busy}
              className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Unregister
            </button>
          </div>

          {showLogs && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 max-h-48 overflow-y-auto space-y-1.5 font-mono text-[11px]">
              {snapshot.logs.length === 0 ? (
                <p className="text-slate-500">No events yet.</p>
              ) : (
                [...snapshot.logs].reverse().map((entry, idx) => (
                  <div key={`${entry.timestamp}-${idx}`} className="flex gap-2">
                    <span className="text-slate-500 shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>
                    <span
                      className={
                        entry.level === "error"
                          ? "text-rose-400"
                          : entry.level === "warn"
                            ? "text-amber-300"
                            : "text-slate-300"
                      }
                    >
                      {entry.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
