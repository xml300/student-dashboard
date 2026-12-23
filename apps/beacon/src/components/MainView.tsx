import { useMemo, useState, type FormEvent } from "react";
import {
  Settings,
  Pencil,
  Check,
  X,
  Search,
  RefreshCw,
  AlertTriangle,
  Users,
} from "lucide-react";
import type {
  ActiveSessionPayload,
  BeaconProfile,
  BeaconSnapshot,
} from "../lib/tauri";
import { ToggleSwitch } from "./ToggleSwitch";

type FilterMode = "all" | "present" | "absent";

interface MainViewProps {
  platform: "android" | "desktop";
  snapshot: BeaconSnapshot;
  profile: BeaconProfile;
  sessionData: ActiveSessionPayload | null;
  sessionLoading: boolean;
  sessionError: string | null;
  pendingStudentIds: Set<number>;
  busy: boolean;
  onToggleAdvertising: () => Promise<void>;
  onRename: (newName: string) => Promise<void>;
  onRefreshSession: () => Promise<void>;
  onOverrideStudent: (studentId: number, attended: boolean) => Promise<void>;
  onOpenSettings: () => void;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function MainView({
  platform,
  snapshot,
  profile,
  sessionData,
  sessionLoading,
  sessionError,
  pendingStudentIds,
  busy,
  onToggleAdvertising,
  onRename,
  onRefreshSession,
  onOverrideStudent,
  onOpenSettings,
}: MainViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.serverName);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");

  const isAdvertising = snapshot.state === "advertising";
  const isStarting = snapshot.state === "starting";
  const hardwareReady =
    snapshot.capabilities.bluetoothAvailable &&
    snapshot.capabilities.peripheralRoleSupported &&
    snapshot.capabilities.permissionsGranted;

  const session = sessionData?.session ?? null;
  const students = sessionData?.students ?? [];
  const presentCount = sessionData?.summary.attendees ?? 0;
  const totalCount = sessionData?.summary.totalStudents ?? 0;

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (filter === "present" && !s.attended) return false;
      if (filter === "absent" && s.attended) return false;
      if (!q) return true;
      return (
        s.username.toLowerCase().includes(q) ||
        s.matricNo.toLowerCase().includes(q)
      );
    });
  }, [students, query, filter]);

  const submitRename = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    await onRename(trimmed);
    setEditingName(false);
  };

  const isAndroid = platform === "android";

  return (
    <div className="flex-1 flex flex-col min-h-0 safe-top safe-bottom">
      {/* Native Top Bar */}
      <header
        className={`shrink-0 flex items-center justify-between gap-2 border-b ${
          isAndroid ? "px-4 h-14" : "px-4 h-12"
        }`}
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {editingName ? (
            <form
              onSubmit={submitRename}
              className="flex items-center gap-1.5 flex-1 max-w-xs"
            >
              <input
                type="text"
                maxLength={20}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="native-input py-1 text-sm font-medium"
                autoFocus
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="Save name"
                className="native-btn-icon h-7 w-7"
                style={{ color: "var(--accent)" }}
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingName(false)}
                aria-label="Cancel rename"
                className="native-btn-icon h-7 w-7"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(profile.serverName);
                setEditingName(true);
              }}
              className="group flex items-center gap-1.5 min-w-0 py-1 px-1.5 -ml-1.5 rounded-md transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
              title="Rename beacon"
            >
              <span className="text-sm font-semibold truncate">
                {profile.serverName}
              </span>
              <Pencil
                className="h-3.5 w-3.5 shrink-0 opacity-45 group-hover:opacity-90 transition-opacity"
                style={{ color: "var(--ink-secondary)" }}
              />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          title="Settings"
          className={`native-btn-icon ${isAndroid ? "h-10 w-10" : "h-8 w-8"}`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-0 p-3.5 gap-3">
        {/* Compact warning strip (only when hardware/sync has an actual issue) */}
        {!hardwareReady && (
          <div
            className="shrink-0 rounded-lg px-3 py-2 text-xs flex items-center gap-2"
            style={{
              backgroundColor: "var(--warn-soft)",
              color: "var(--warn)",
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{snapshot.capabilities.detail}</span>
          </div>
        )}

        {/* Broadcast Control + Check-In Count */}
        <section className="native-card shrink-0 px-4 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  isAdvertising ? "live-dot" : ""
                }`}
                style={{
                  backgroundColor: isAdvertising
                    ? "var(--live)"
                    : snapshot.state === "error"
                      ? "var(--danger)"
                      : "var(--ink-tertiary)",
                }}
              />
              <span className="text-sm font-medium">
                {isAdvertising
                  ? "Broadcasting"
                  : isStarting
                    ? "Starting..."
                    : "Not broadcasting"}
              </span>
            </div>

            <div
              className="flex items-center gap-2 text-xs tabular-nums"
              style={{ color: "var(--ink-secondary)" }}
            >
              {session ? (
                <>
                  <span className="font-semibold" style={{ color: "var(--ink)" }}>
                    {presentCount} / {totalCount}
                  </span>
                  <span>checked in</span>
                  <span style={{ color: "var(--ink-tertiary)" }}>·</span>
                  <span className="font-mono-num truncate">
                    {session.courseCode}
                  </span>
                </>
              ) : (
                <span>
                  {snapshot.readCount > 0
                    ? `${snapshot.readCount} check-in pings`
                    : "No active session"}
                </span>
              )}
            </div>
          </div>

          <ToggleSwitch
            checked={isAdvertising}
            disabled={busy || isStarting}
            onChange={() => {
              void onToggleAdvertising();
            }}
            ariaLabel={
              isAdvertising ? "Stop broadcasting" : "Start broadcasting"
            }
            activeColor="live"
          />
        </section>

        {/* Student Roster Table */}
        <section className="native-card flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Toolbar */}
          <div
            className="shrink-0 px-3 py-2 border-b flex items-center gap-2"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--ink-tertiary)" }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border-0 focus:outline-none select-text"
                style={{
                  backgroundColor: "var(--surface-subtle)",
                  color: "var(--ink)",
                }}
              />
            </div>

            <div
              className="inline-flex rounded-md p-0.5 shrink-0 text-[11px] font-medium"
              style={{ backgroundColor: "var(--surface-subtle)" }}
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "present", label: "In" },
                  { id: "absent", label: "Out" },
                ] as const
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className="px-2 py-1 rounded transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? "var(--surface)" : "transparent",
                      color: active ? "var(--ink)" : "var(--ink-secondary)",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void onRefreshSession()}
              disabled={sessionLoading}
              aria-label="Refresh attendance"
              title="Refresh"
              className="native-btn-icon h-7 w-7 shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${sessionLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {/* Column Header (Desktop) */}
          {session && !isAndroid && (
            <div
              className="shrink-0 grid grid-cols-[1fr_92px_54px] items-center px-3.5 py-1.5 border-b text-[11px] font-medium"
              style={{
                borderColor: "var(--border)",
                backgroundColor: "var(--surface-subtle)",
                color: "var(--ink-tertiary)",
              }}
            >
              <span>Student</span>
              <span>Status</span>
              <span className="text-right">Present</span>
            </div>
          )}

          {/* List Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border)]">
            {sessionError ? (
              <div
                className="p-6 text-center text-xs space-y-2"
                style={{ color: "var(--ink-secondary)" }}
              >
                <p>{sessionError}</p>
                <button
                  type="button"
                  onClick={() => void onRefreshSession()}
                  className="text-xs font-medium cursor-pointer"
                  style={{ color: "var(--accent)" }}
                >
                  Try again
                </button>
              </div>
            ) : !session ? (
              <div
                className="h-full flex flex-col items-center justify-center p-6 text-center gap-2"
                style={{ color: "var(--ink-tertiary)" }}
              >
                <Users className="h-6 w-6 opacity-50" />
                <p className="text-xs">
                  Open a session in AttendIQ to view check-ins.
                </p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div
                className="p-6 text-center text-xs"
                style={{ color: "var(--ink-tertiary)" }}
              >
                No matching students.
              </div>
            ) : (
              filteredStudents.map((student) => {
                const saving = pendingStudentIds.has(student.studentId);
                const checkedTime = formatShortTime(student.recordedAt);

                return (
                  <div
                    key={student.studentId}
                    className={`grid items-center gap-2 transition-colors hover:bg-[var(--surface-hover)] ${
                      isAndroid
                        ? "grid-cols-[1fr_auto] px-4 py-3"
                        : "grid-cols-[1fr_92px_54px] px-3.5 py-2.5"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium truncate leading-snug">
                        {student.username}
                      </p>
                      <div
                        className="flex items-center gap-1.5 text-[11px] font-mono-num truncate"
                        style={{ color: "var(--ink-tertiary)" }}
                      >
                        <span>{student.matricNo}</span>
                        {isAndroid && (
                          <>
                            <span>·</span>
                            <span
                              style={{
                                color: student.attended
                                  ? "var(--live)"
                                  : "var(--ink-tertiary)",
                              }}
                            >
                              {student.attended
                                ? checkedTime || "Present"
                                : "Absent"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {!isAndroid && (
                      <div className="text-xs tabular-nums">
                        {student.attended ? (
                          <span
                            className="inline-flex items-center gap-1.5 font-medium"
                            style={{ color: "var(--live)" }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: "var(--live)" }}
                            />
                            {checkedTime || "Present"}
                          </span>
                        ) : (
                          <span style={{ color: "var(--ink-tertiary)" }}>
                            Absent
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <ToggleSwitch
                        size="sm"
                        checked={student.attended}
                        disabled={saving}
                        activeColor="live"
                        ariaLabel={`Mark ${student.username} ${
                          student.attended ? "absent" : "present"
                        }`}
                        onChange={(next) => {
                          void onOverrideStudent(student.studentId, next);
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
