import React, { useEffect, useState } from "react";
import { Save, SlidersHorizontal } from "lucide-react";
import type {
  AdminCourseAttendanceSettingsResponse,
  CheckInMethod,
  ExcusedPolicy,
} from "@attendiq/shared";
import { api } from "@/lib/api";

interface CourseAttendanceSettingsPanelProps {
  courseCode: string;
  onSaved?: (policy: AdminCourseAttendanceSettingsResponse) => void;
}

export default function CourseAttendanceSettingsPanel({
  courseCode,
  onSaved,
}: CourseAttendanceSettingsPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [lateWeight, setLateWeight] = useState<number>(0.5);
  const [excusedPolicy, setExcusedPolicy] = useState<ExcusedPolicy>("exclude");
  const [defaultCheckInMethod, setDefaultCheckInMethod] = useState<CheckInMethod>("ble");
  const [defaultDuration, setDefaultDuration] = useState<number>(30);
  const [defaultLateAfterMinutes, setDefaultLateAfterMinutes] = useState<string>("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<AdminCourseAttendanceSettingsResponse>(
        `/admin/attendance/courses/${encodeURIComponent(courseCode)}/settings`
      )
      .then((res) => {
        if (!active) return;
        setLateWeight(res.lateWeight);
        setExcusedPolicy(res.excusedPolicy);
        setDefaultCheckInMethod(res.defaultCheckInMethod);
        setDefaultDuration(res.defaultDuration);
        setDefaultLateAfterMinutes(
          res.defaultLateAfterMinutes != null ? String(res.defaultLateAfterMinutes) : ""
        );
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseCode]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const parsedLate =
        defaultLateAfterMinutes.trim() === ""
          ? null
          : Number.parseInt(defaultLateAfterMinutes, 10);
      const updated = await api.put<AdminCourseAttendanceSettingsResponse>(
        `/admin/attendance/courses/${encodeURIComponent(courseCode)}/settings`,
        {
          lateWeight,
          excusedPolicy,
          defaultCheckInMethod,
          defaultDuration,
          defaultLateAfterMinutes:
            parsedLate !== null && Number.isFinite(parsedLate) && parsedLate > 0
              ? parsedLate
              : null,
        }
      );
      setMessage({ type: "success", text: "Course attendance policy saved." });
      onSaved?.(updated);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-36 rounded-[8px] border border-border bg-surface animate-pulse" />;
  }

  return (
    <form onSubmit={handleSave} className="ledger-surface p-5 space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="font-display text-base font-medium text-foreground">
            Attendance Policy & Session Defaults
          </h3>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-primary text-xs min-h-[36px] disabled:opacity-55"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Policy"}
        </button>
      </div>

      {message && (
        <div
          className={`rounded-[6px] border px-3 py-2 text-xs ${
            message.type === "success"
              ? "border-status-present/30 bg-status-present-soft text-status-present"
              : "border-status-absent/30 bg-status-absent-soft text-status-absent"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-foreground block">
            Late Credit Weight ({Math.round(lateWeight * 100)}%)
          </span>
          <select
            value={String(lateWeight)}
            onChange={(e) => setLateWeight(Number(e.target.value))}
            className="admin-input text-xs"
          >
            <option value="1">100% (Counts as Present)</option>
            <option value="0.75">75% credit</option>
            <option value="0.5">50% (Half credit)</option>
            <option value="0.25">25% credit</option>
            <option value="0">0% (Counts as Absent)</option>
          </select>
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-foreground block">
            Excused Absence Policy
          </span>
          <select
            value={excusedPolicy}
            onChange={(e) => setExcusedPolicy(e.target.value as ExcusedPolicy)}
            className="admin-input text-xs"
          >
            <option value="exclude">Exclude from denominator</option>
            <option value="present">Count as Present (100%)</option>
            <option value="absent">Count as Absent (0%)</option>
          </select>
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-foreground block">
            Default Check-in Method
          </span>
          <select
            value={defaultCheckInMethod}
            onChange={(e) =>
              setDefaultCheckInMethod(e.target.value as CheckInMethod)
            }
            className="admin-input text-xs"
          >
            <option value="ble">BLE Beacon</option>
            <option value="qr">Rotating QR / 6-Digit Code</option>
            <option value="manual">Manual Roll Call</option>
          </select>
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-foreground block">
            Default Duration (minutes)
          </span>
          <input
            type="number"
            min={5}
            max={480}
            value={defaultDuration}
            onChange={(e) => setDefaultDuration(Number(e.target.value) || 30)}
            className="admin-input text-xs"
          />
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-foreground block">
            Default Late Cutoff (min after start)
          </span>
          <input
            type="number"
            min={1}
            max={480}
            placeholder="None (no late window)"
            value={defaultLateAfterMinutes}
            onChange={(e) => setDefaultLateAfterMinutes(e.target.value)}
            className="admin-input text-xs"
          />
        </label>
      </div>
    </form>
  );
}
