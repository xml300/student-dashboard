import React, { useEffect, useState } from "react";
import { CalendarClock, Play, Plus, Trash2 } from "lucide-react";
import type {
  CheckInMethod,
  CourseScheduleItem,
  SessionType,
} from "@attendiq/shared";
import { api } from "@/lib/api";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface RecurringSchedulesPanelProps {
  courseCode: string;
  onSessionStarted?: (sessionId: number) => void;
}

export default function RecurringSchedulesPanel({
  courseCode,
  onSessionStarted,
}: RecurringSchedulesPanelProps) {
  const [schedules, setSchedules] = useState<CourseScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dayOfWeek, setDayOfWeek] = useState<number>(1);
  const [startTime, setStartTime] = useState<string>("09:00");
  const [duration, setDuration] = useState<number>(30);
  const [lateAfterMinutes, setLateAfterMinutes] = useState<string>("10");
  const [checkInMethod, setCheckInMethod] = useState<CheckInMethod>("qr");
  const [sessionType, setSessionType] = useState<SessionType>("lecture");
  const [location, setLocation] = useState<string>("");
  const [autoOpen, setAutoOpen] = useState<boolean>(false);

  const fetchSchedules = async () => {
    setLoading(true);
    try {
      const data = await api.get<CourseScheduleItem[]>(
        `/admin/schedule/recurring?courseCode=${encodeURIComponent(courseCode)}`
      );
      setSchedules(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load recurring schedules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, [courseCode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const parsedLate =
        lateAfterMinutes.trim() === ""
          ? null
          : Number.parseInt(lateAfterMinutes, 10);
      await api.post("/admin/schedule/recurring", {
        courseCode,
        dayOfWeek,
        startTime,
        duration,
        lateAfterMinutes:
          parsedLate !== null && Number.isFinite(parsedLate) && parsedLate > 0
            ? parsedLate
            : null,
        checkInMethod,
        sessionType,
        location: location.trim() || null,
        autoOpen,
      });
      setLocation("");
      await fetchSchedules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add recurring slot.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/schedule/recurring/${id}`);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete schedule.");
    }
  };

  const handleToggleAutoOpen = async (item: CourseScheduleItem) => {
    try {
      const updated = await api.put<CourseScheduleItem>(
        `/admin/schedule/recurring/${item.id}`,
        { autoOpen: !item.autoOpen }
      );
      setSchedules((prev) => prev.map((s) => (s.id === item.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update schedule.");
    }
  };

  const handleStartNow = async (id: number) => {
    setStartingId(id);
    setError(null);
    try {
      const spawned = await api.post<{ id: number }>(
        `/admin/schedule/recurring/${id}/start`
      );
      onSessionStarted?.(spawned.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start session from template.");
    } finally {
      setStartingId(null);
    }
  };

  return (
    <section className="ledger-surface p-5 space-y-5">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
        <h3 className="font-display text-base font-medium text-foreground">
          Recurring Weekly Schedule
        </h3>
      </div>

      {error && (
        <div className="rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3 py-2 text-xs text-status-absent">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-[8px] border border-border bg-surface-muted/40 p-4"
      >
        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Day</span>
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(Number(e.target.value))}
            className="admin-input text-xs"
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Start Time</span>
          <input
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="admin-input text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Method</span>
          <select
            value={checkInMethod}
            onChange={(e) => setCheckInMethod(e.target.value as CheckInMethod)}
            className="admin-input text-xs"
          >
            <option value="ble">BLE Beacon</option>
            <option value="qr">Rotating QR / PIN</option>
            <option value="manual">Manual Roll Call</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Type</span>
          <select
            value={sessionType}
            onChange={(e) => setSessionType(e.target.value as SessionType)}
            className="admin-input text-xs"
          >
            <option value="lecture">Lecture</option>
            <option value="lab">Lab</option>
            <option value="tutorial">Tutorial</option>
            <option value="exam">Exam</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Duration (min)</span>
          <input
            type="number"
            min={5}
            max={480}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value) || 30)}
            className="admin-input text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Late Cutoff (min)</span>
          <input
            type="number"
            min={1}
            max={480}
            placeholder="Optional"
            value={lateAfterMinutes}
            onChange={(e) => setLateAfterMinutes(e.target.value)}
            className="admin-input text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Room / Location</span>
          <input
            type="text"
            placeholder="e.g. Hall B"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="admin-input text-xs"
          />
        </label>

        <div className="flex flex-col justify-end gap-2">
          <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={autoOpen}
              onChange={(e) => setAutoOpen(e.target.checked)}
              className="rounded border-border"
            />
            <span>Auto-open on schedule</span>
          </label>
          <button
            type="submit"
            disabled={creating}
            className="btn-primary text-xs min-h-[36px] disabled:opacity-55"
          >
            <Plus className="h-3.5 w-3.5" />
            {creating ? "Adding..." : "Add Slot"}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-24 rounded-[6px] bg-surface-muted animate-pulse" />
      ) : schedules.length === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">
          No recurring weekly slots configured for {courseCode}.
        </p>
      ) : (
        <div className="divide-y divide-border rounded-[8px] border border-border overflow-hidden">
          {schedules.map((item) => (
            <div
              key={item.id}
              className="p-3.5 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  {DAYS[item.dayOfWeek]} at{" "}
                  <span className="font-mono-tabular">{item.startTime}</span> ·{" "}
                  {item.duration}m{" "}
                  <span className="uppercase text-[11px] font-mono-tabular px-1.5 py-0.5 rounded bg-surface-muted text-muted-foreground">
                    {item.checkInMethod}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.sessionType}
                  {item.location ? ` · ${item.location}` : ""}
                  {item.lateAfterMinutes != null
                    ? ` · Late after ${item.lateAfterMinutes}m`
                    : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleAutoOpen(item)}
                  className={`px-2.5 py-1 rounded-[5px] text-xs font-medium border cursor-pointer ${
                    item.autoOpen
                      ? "border-status-present/40 bg-status-present-soft text-status-present"
                      : "border-border bg-surface text-muted-foreground"
                  }`}
                >
                  {item.autoOpen ? "Auto-Open: ON" : "Auto-Open: OFF"}
                </button>
                <button
                  type="button"
                  disabled={startingId === item.id}
                  onClick={() => handleStartNow(item.id)}
                  className="btn-secondary text-xs min-h-[34px]"
                >
                  <Play className="h-3 w-3" />
                  {startingId === item.id ? "Starting..." : "Start Now"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete recurring slot"
                  className="p-1.5 rounded-[5px] text-muted-foreground hover:text-status-absent hover:bg-status-absent-soft cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
