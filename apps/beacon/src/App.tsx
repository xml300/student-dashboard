import { useCallback, useEffect, useState } from "react";
import type { BeaconMode } from "@attendiq/shared";
import { AlertCircle } from "lucide-react";
import {
  beaconApi,
  detectPlatform,
  type ActiveSessionPayload,
  type BeaconSnapshot,
  type RegisterArgs,
} from "./lib/tauri";
import { OnboardingView } from "./components/OnboardingView";
import { MainView } from "./components/MainView";
import { AppShell, type BeaconView } from "./components/AppShell";
import {
  SettingsView,
  type ThemePreference,
} from "./components/SettingsView";

function getSavedThemePref(): ThemePreference {
  const saved = localStorage.getItem("attendiq-beacon-theme");
  if (saved === "light" || saved === "dark" || saved === "system") return saved;
  return "system";
}

function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "light" || pref === "dark") return pref;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function App() {
  const [themePref, setThemePref] = useState<ThemePreference>(getSavedThemePref);
  const [view, setView] = useState<BeaconView>("main");
  const [snapshot, setSnapshot] = useState<BeaconSnapshot | null>(null);
  const [sessionData, setSessionData] = useState<ActiveSessionPayload | null>(
    null
  );
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [pendingStudentIds, setPendingStudentIds] = useState<Set<number>>(
    () => new Set()
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const platform = detectPlatform(snapshot?.capabilities);

  // Apply OS-native platform attribute
  useEffect(() => {
    document.documentElement.setAttribute("data-platform", platform);
  }, [platform]);

  // Apply theme (following OS preference when set to "system")
  useEffect(() => {
    localStorage.setItem("attendiq-beacon-theme", themePref);
    const apply = () => {
      const resolved = resolveTheme(themePref);
      document.documentElement.classList.toggle("dark", resolved === "dark");
      document.documentElement.setAttribute("data-theme", resolved);
    };
    apply();

    if (themePref !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [themePref]);

  // Subscribe to native beacon state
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

  const isConnected = Boolean(snapshot?.profile?.connected);

  const fetchSession = useCallback(async (silent = false) => {
    if (!silent) setSessionLoading(true);
    try {
      const data = await beaconApi.getActiveSession();
      setSessionData(data);
      setSessionError(null);
    } catch (err) {
      if (!silent) setSessionError(String(err));
    } finally {
      if (!silent) setSessionLoading(false);
    }
  }, []);

  // Poll active session & student check-ins while connected and on main screen
  useEffect(() => {
    if (!isConnected) {
      setSessionData(null);
      setSessionError(null);
      setView("main");
      return;
    }

    void fetchSession(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSession(true);
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [isConnected, fetchSession]);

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

  const handleDisconnect = async () => {
    await runAction(() => beaconApi.disconnectDevice());
    setView("main");
  };

  const handleOverrideStudent = async (studentId: number, attended: boolean) => {
    const activeSession = sessionData?.session;
    if (!activeSession) return;

    setPendingStudentIds((prev) => new Set(prev).add(studentId));
    setErrorMsg(null);

    // Optimistic update
    const prevData = sessionData;
    setSessionData((curr) => {
      if (!curr) return curr;
      const students = curr.students.map((s) =>
        s.studentId === studentId
          ? {
              ...s,
              attended,
              recordedAt: attended ? new Date().toISOString() : null,
            }
          : s
      );
      return {
        ...curr,
        summary: {
          attendees: students.filter((s) => s.attended).length,
          totalStudents: students.length,
        },
        students,
      };
    });

    try {
      const res = await beaconApi.overrideAttendance({
        sessionId: activeSession.id,
        studentId,
        attended,
      });
      setSessionData((curr) => {
        if (!curr) return curr;
        const students = curr.students.map((s) =>
          s.studentId === res.studentId
            ? { ...s, attended: res.attended, recordedAt: res.recordedAt }
            : s
        );
        return {
          ...curr,
          summary: {
            attendees: students.filter((s) => s.attended).length,
            totalStudents: students.length,
          },
          students,
        };
      });
    } catch (err) {
      setSessionData(prevData);
      setErrorMsg(String(err));
    } finally {
      setPendingStudentIds((prev) => {
        const next = new Set(prev);
        next.delete(studentId);
        return next;
      });
    }
  };

  const activeError = errorMsg ?? snapshot?.lastError ?? null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-surface text-on-surface">
      {activeError && (
        <div className="shrink-0 px-4 py-2 text-xs flex items-center justify-between gap-2 border-b border-outline-variant bg-error-container text-on-error-container">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{activeError}</span>
          </div>
          {errorMsg && (
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold shrink-0 cursor-pointer hover:underline"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {!snapshot ? (
        <div className="flex-1 flex items-center justify-center text-xs text-on-surface-variant">
          Loading...
        </div>
      ) : !snapshot.profile || !snapshot.profile.connected ? (
        <OnboardingView
          platform={platform}
          capabilities={snapshot.capabilities}
          initialProfile={snapshot.profile}
          busy={busy}
          onRegister={handleRegister}
          onRecheckCaps={handleRecheckCaps}
        />
      ) : (
        <AppShell
          platform={platform}
          view={view}
          profile={snapshot.profile}
          isAdvertising={snapshot.state === "advertising"}
          onNavigate={setView}
        >
          {view === "settings" ? (
            <SettingsView
              platform={platform}
              snapshot={snapshot}
              profile={snapshot.profile}
              themePref={themePref}
              busy={busy}
              onThemeChange={setThemePref}
              onModeChange={handleModeChange}
              onRecheckCaps={handleRecheckCaps}
              onDisconnect={handleDisconnect}
            />
          ) : (
            <MainView
              platform={platform}
              snapshot={snapshot}
              profile={snapshot.profile}
              sessionData={sessionData}
              sessionLoading={sessionLoading}
              sessionError={sessionError}
              pendingStudentIds={pendingStudentIds}
              busy={busy}
              onToggleAdvertising={handleToggleAdvertising}
              onRename={handleRename}
              onRefreshSession={() => fetchSession(false)}
              onOverrideStudent={handleOverrideStudent}
            />
          )}
        </AppShell>
      )}
    </div>
  );
}
