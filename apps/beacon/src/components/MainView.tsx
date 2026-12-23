import { useMemo, useState, type FormEvent } from "react";
import {
  Pencil,
  Check,
  X,
  Search,
  RefreshCw,
  AlertTriangle,
  Users,
  GraduationCap,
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
}: MainViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.serverName);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");

  const isAndroid = platform === "android";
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
  const absentCount = Math.max(0, totalCount - presentCount);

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

  const renderTitleEditor = (headingSizeClass: string) =>
    editingName ? (
      <form
        onSubmit={submitRename}
        className="flex items-center gap-2 flex-1 max-w-xs"
      >
        <input
          type="text"
          maxLength={20}
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          className="beacon-input py-1.5 text-sm font-medium"
          autoFocus
        />
        <button
          type="submit"
          disabled={busy}
          aria-label="Save name"
          className="beacon-icon-btn text-primary shrink-0"
        >
          <Check className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setEditingName(false)}
          aria-label="Cancel rename"
          className="beacon-icon-btn shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </form>
    ) : (
      <div className="flex items-center gap-2.5 min-w-0">
        <h1
          className={`font-headline font-semibold text-on-surface truncate ${headingSizeClass}`}
        >
          {profile.serverName}
        </h1>
        <button
          type="button"
          onClick={() => {
            setDraftName(profile.serverName);
            setEditingName(true);
          }}
          aria-label="Edit beacon name"
          title="Edit beacon name"
          className="beacon-icon-btn shrink-0"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>
    );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Mobile Sticky Top App Bar */}
      <header
        className={`${
          isAndroid ? "flex" : "flex md:hidden"
        } shrink-0 px-4 py-3 bg-surface-container-low border-b border-outline-variant items-center justify-between gap-3 safe-top`}
      >
        {renderTitleEditor("text-[20px] leading-[26px] tracking-[-0.15px]")}
        {session && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant shrink-0">
            <span className="font-mono text-xs text-on-surface">
              {session.courseCode}
            </span>
          </span>
        )}
      </header>

      {/* Scrollable Main Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div
          className={`w-full flex flex-col ${
            isAndroid
              ? "p-4 gap-4"
              : "p-4 md:p-6 gap-4 md:gap-6 max-w-5xl"
          }`}
        >
          {/* Desktop Top Header */}
          {!isAndroid && (
            <header className="hidden md:flex items-center justify-between gap-4">
              {renderTitleEditor("text-2xl leading-[30px] tracking-[-0.2px]")}
              {session && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline-variant shrink-0">
                  <GraduationCap
                    className="w-3.5 h-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs text-on-surface">
                    {session.courseCode}
                  </span>
                </span>
              )}
            </header>
          )}

          {/* Hardware Warning Strip */}
          {!hardwareReady && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 bg-surface-container border border-outline-variant text-tertiary">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="truncate">{snapshot.capabilities.detail}</span>
            </div>
          )}

          {/* Broadcasting Status Card */}
          <article className="rounded-xl bg-surface-container border border-outline-variant p-4 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    isAdvertising
                      ? "bg-secondary live-dot"
                      : snapshot.state === "error"
                        ? "bg-error"
                        : "bg-outline"
                  }`}
                />
                <h2 className="font-headline text-[18px] leading-6 font-semibold text-on-surface">
                  {isAdvertising
                    ? "Broadcasting"
                    : isStarting
                      ? "Starting..."
                      : "Paused"}
                </h2>
              </div>
              <p className="text-[13px] leading-[18px] text-on-surface-variant tabular-nums truncate">
                {session ? (
                  <>
                    <span className="font-semibold text-on-surface">
                      {presentCount} / {totalCount}
                    </span>{" "}
                    checked in ·{" "}
                    <span className="font-mono text-xs">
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
              </p>
            </div>

            <ToggleSwitch
              checked={isAdvertising}
              disabled={busy || isStarting}
              activeColor="live"
              ariaLabel={
                isAdvertising
                  ? "Stop BLE broadcasting"
                  : "Start BLE broadcasting"
              }
              onChange={() => {
                void onToggleAdvertising();
              }}
            />
          </article>

          {/* Search & Filter Toolbar */}
          <div
            className={`flex gap-3 ${
              isAndroid
                ? "flex-col"
                : "flex-col md:flex-row md:items-center md:justify-between"
            }`}
          >
            <label className="relative flex items-center flex-1 min-w-0">
              <span className="sr-only">Search students</span>
              <Search
                aria-hidden="true"
                className="w-[18px] h-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students..."
                className="beacon-input pl-10"
              />
            </label>

            <div className="flex items-center justify-between gap-2 shrink-0">
              <div
                role="group"
                aria-label="Filter attendance"
                className={`rounded-lg bg-surface-container-low border border-outline-variant p-1 gap-1 ${
                  isAndroid
                    ? "flex-1 grid grid-cols-3"
                    : "flex-1 grid grid-cols-3 md:flex-none md:inline-flex"
                }`}
              >
                {(
                  [
                    {
                      id: "all",
                      desktopLabel: "All",
                      mobileLabel: `All (${totalCount})`,
                    },
                    {
                      id: "present",
                      desktopLabel: "In",
                      mobileLabel: `In (${presentCount})`,
                    },
                    {
                      id: "absent",
                      desktopLabel: "Out",
                      mobileLabel: `Out (${absentCount})`,
                    },
                  ] as const
                ).map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFilter(item.id)}
                      className={`px-3 py-1 rounded-md text-xs font-medium text-center transition-colors duration-120 cursor-pointer ${
                        active
                          ? "bg-surface-container-highest text-on-surface"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span className={isAndroid ? "" : "md:hidden"}>
                        {item.mobileLabel}
                      </span>
                      {!isAndroid && (
                        <span className="hidden md:inline">
                          {item.desktopLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void onRefreshSession()}
                disabled={sessionLoading}
                aria-label="Refresh roster"
                title="Refresh roster"
                className="beacon-icon-btn shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 ${sessionLoading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* Student Roster */}
          {sessionError ? (
            <div className="rounded-xl bg-surface-container border border-outline-variant p-8 text-center text-sm space-y-2 text-on-surface-variant">
              <p>{sessionError}</p>
              <button
                type="button"
                onClick={() => void onRefreshSession()}
                className="text-xs font-semibold text-primary cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : !session ? (
            <div className="rounded-xl bg-surface-container border border-outline-variant py-12 px-6 flex flex-col items-center justify-center text-center gap-2 text-on-surface-variant">
              <Users className="w-6 h-6 opacity-50" />
              <p className="text-sm">
                Open a session in AttendIQ to view live check-ins.
              </p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl bg-surface-container border border-outline-variant p-8 text-center text-sm text-on-surface-variant">
              No matching students.
            </div>
          ) : (
            <>
              {/* Desktop Roster Table */}
              {!isAndroid && (
                <div className="hidden md:block w-full rounded-xl bg-surface-container border border-outline-variant overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low">
                        <th
                          scope="col"
                          className="px-4 py-3 text-xs font-medium text-on-surface-variant"
                        >
                          Student
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-right text-xs font-medium text-on-surface-variant"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-right w-24 text-xs font-medium text-on-surface-variant"
                        >
                          Present
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {filteredStudents.map((student) => {
                        const saving = pendingStudentIds.has(student.studentId);
                        const checkedTime = formatShortTime(student.recordedAt);

                        return (
                          <tr
                            key={student.studentId}
                            className="hover:bg-surface-container-high transition-colors duration-120"
                          >
                            <td className="px-4 py-3">
                              <div className="flex flex-col">
                                <span className="text-[15px] leading-5 font-semibold text-on-surface">
                                  {student.username}
                                </span>
                                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                  {student.matricNo}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {student.attended ? (
                                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-secondary tabular-nums">
                                  <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                                  {checkedTime || "Present"}
                                </span>
                              ) : (
                                <span className="text-[13px] text-on-surface-variant">
                                  Absent
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex justify-end">
                                <ToggleSwitch
                                  checked={student.attended}
                                  disabled={saving}
                                  activeColor="live"
                                  ariaLabel={`Toggle ${student.username} attendance`}
                                  onChange={(next) => {
                                    void onOverrideStudent(
                                      student.studentId,
                                      next
                                    );
                                  }}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Mobile Roster List */}
              <section
                aria-label="Student roster"
                className={`${
                  isAndroid ? "block" : "block md:hidden"
                } rounded-xl bg-surface-container border border-outline-variant divide-y divide-outline-variant overflow-hidden`}
              >
                {filteredStudents.map((student) => {
                  const saving = pendingStudentIds.has(student.studentId);
                  const checkedTime = formatShortTime(student.recordedAt);

                  return (
                    <div
                      key={student.studentId}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-[15px] leading-5 font-semibold text-on-surface truncate">
                          {student.username}
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs text-on-surface-variant tabular-nums truncate">
                            {student.matricNo}
                          </span>
                          <span className="text-outline">·</span>
                          {student.attended ? (
                            <span className="font-mono text-xs text-secondary tabular-nums shrink-0">
                              {checkedTime || "Present"}
                            </span>
                          ) : (
                            <span className="text-[13px] text-on-surface-variant shrink-0">
                              Absent
                            </span>
                          )}
                        </div>
                      </div>

                      <ToggleSwitch
                        checked={student.attended}
                        disabled={saving}
                        activeColor="live"
                        ariaLabel={`Toggle ${student.username} attendance`}
                        onChange={(next) => {
                          void onOverrideStudent(student.studentId, next);
                        }}
                      />
                    </div>
                  );
                })}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
