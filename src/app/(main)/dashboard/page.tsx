"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import {
  AcademicCapIcon,
  CalendarDaysIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  DevicePhoneMobileIcon,
  BellAlertIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowRightIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  BookOpenIcon,
} from "@heroicons/react/24/outline";

type DeviceInfo = {
  name: string | null;
  id: string;
  lastActive: string;
};

type RawAttendanceStat = {
  label: string;
  value: number | string;
};

type AttendanceStat = RawAttendanceStat & {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  accent: string;
  iconBg: string;
};

type Notification = {
  message: string;
  time: string;
};

type Activity = {
  detail: string;
  time: string;
};

type DashboardPayload = {
  regNo?: string;
  userName?: string;
  attendanceStats: RawAttendanceStat[];
  attendanceNotifications: Notification[];
  attendanceActivity: Activity[];
  deviceInfo: DeviceInfo | null;
};

const STAT_STYLES = [
  {
    icon: AcademicCapIcon,
    accent: "text-blue-600 dark:text-blue-400",
    iconBg: "bg-blue-500/10 border-blue-500/20",
  },
  {
    icon: ClipboardDocumentCheckIcon,
    accent: "text-emerald-600 dark:text-emerald-400",
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
  },
  {
    icon: CalendarDaysIcon,
    accent: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-500/10 border-amber-500/20",
  },
  {
    icon: ClockIcon,
    accent: "text-teal-600 dark:text-teal-400",
    iconBg: "bg-teal-500/10 border-teal-500/20",
  },
];

const DashboardPage = () => {
  const [studentLabel, setStudentLabel] = useState("");
  const [attendanceStats, setAttendanceStats] = useState<AttendanceStat[]>([]);
  const [attendanceNotifications, setAttendanceNotifications] = useState<
    Notification[]
  >([]);
  const [attendanceActivity, setAttendanceActivity] = useState<Activity[]>([]);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<DashboardPayload>("/dashboard");
      setStudentLabel(data.regNo || data.userName || "Student");
      setAttendanceStats(
        (data.attendanceStats || []).map((stat, index) => ({
          ...stat,
          ...STAT_STYLES[index % STAT_STYLES.length],
        }))
      );
      setAttendanceNotifications(data.attendanceNotifications || []);
      setAttendanceActivity(data.attendanceActivity || []);
      setDeviceInfo(data.deviceInfo ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-56 rounded-lg bg-surface-subtle" />
            <div className="h-4 w-72 rounded-md bg-surface-subtle" />
          </div>
          <div className="h-10 w-36 rounded-lg bg-surface-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="admin-card p-5 h-28 bg-surface-subtle/40" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 admin-card p-6 h-64 bg-surface-subtle/40" />
          <div className="admin-card p-6 h-64 bg-surface-subtle/40" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-card p-8 max-w-lg mx-auto my-12 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center">
          <ExclamationTriangleIcon className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Unable to load dashboard
          </h2>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="btn-primary inline-flex items-center gap-2"
        >
          <ArrowPathIcon className="h-4 w-4" />
          <span>Try again</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Welcome back
            </h1>
            {studentLabel && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-primary-accent/10 text-primary-accent border border-primary-accent/20">
                {studentLabel}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Track your attendance performance, upcoming sessions, and device
            verification.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/device"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <DevicePhoneMobileIcon className="h-4 w-4" />
            <span>Device</span>
          </Link>
          <Link
            href="/courses"
            className="btn-primary inline-flex items-center gap-2"
          >
            <BookOpenIcon className="h-4 w-4" />
            <span>My Courses</span>
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {attendanceStats.map((stat) => (
          <div
            key={stat.label}
            className="admin-card p-5 flex items-start justify-between gap-4 hover:border-primary-accent/40 transition-colors"
          >
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {stat.label}
              </p>
              <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                {stat.value}
              </p>
            </div>
            <div
              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${stat.iconBg} ${stat.accent}`}
            >
              <stat.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Alerts + Recent History */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Attendance Alerts */}
          <section className="admin-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <BellAlertIcon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Upcoming Sessions
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Scheduled lecture attendance windows
                  </p>
                </div>
              </div>
              <Link
                href="/courses"
                className="text-xs font-semibold text-primary-accent hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                <span>All courses</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>

            {attendanceNotifications.length > 0 ? (
              <ul className="space-y-2.5">
                {attendanceNotifications.map((n, i) => (
                  <li
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-surface-subtle/60 border border-border-color px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-2 w-2 rounded-full bg-primary-accent shrink-0" />
                      <span className="text-sm font-medium text-foreground truncate">
                        {n.message}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-muted-foreground shrink-0">
                      {n.time}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-border-color py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  No upcoming sessions
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  New class attendance alerts will appear here.
                </p>
              </div>
            )}
          </section>

          {/* Attendance History */}
          <section className="admin-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-foreground">
                  Recent Attendance History
                </h2>
                <p className="text-xs text-muted-foreground">
                  Your latest check-ins and missed classes
                </p>
              </div>
            </div>

            {attendanceActivity.length > 0 ? (
              <ul className="divide-y divide-border-color">
                {attendanceActivity.map((act, i) => {
                  const isPresent = act.detail
                    .toLowerCase()
                    .includes("present");
                  return (
                    <li
                      key={i}
                      className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isPresent ? (
                          <CheckCircleIcon className="h-5 w-5 text-emerald-500 shrink-0" />
                        ) : (
                          <XCircleIcon className="h-5 w-5 text-red-500 shrink-0" />
                        )}
                        <span className="text-sm font-medium text-foreground truncate">
                          {act.detail}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            isPresent
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                              : "bg-red-500/10 text-red-700 dark:text-red-400"
                          }`}
                        >
                          {isPresent ? "Present" : "Missed"}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono">
                          {act.time}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-border-color py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  No attendance records yet
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Once you check in to lectures, your history will show here.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Registered Device */}
        <div className="space-y-6">
          <section className="admin-card p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Registered Device
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    deviceInfo
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      deviceInfo ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {deviceInfo ? "Authorized" : "Action Needed"}
                </span>
              </div>

              {deviceInfo ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 rounded-xl bg-primary-accent/10 border border-primary-accent/20 text-primary-accent flex items-center justify-center shrink-0">
                      <DevicePhoneMobileIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {deviceInfo.name || "Authorized Device"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Last active: {deviceInfo.lastActive}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-surface-subtle border border-border-color p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                      Device UUID
                    </p>
                    <p className="text-xs font-mono text-foreground break-all">
                      {deviceInfo.id}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-surface-subtle/60 border border-dashed border-border-color p-5 text-center space-y-2">
                  <div className="mx-auto h-11 w-11 rounded-xl bg-card-background border border-border-color text-muted-foreground flex items-center justify-center">
                    <DevicePhoneMobileIcon className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    No device authorized
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Authorize your phone or laptop so you can verify attendance
                    in lecture rooms.
                  </p>
                </div>
              )}
            </div>

            <Link
              href="/device"
              className={`w-full inline-flex items-center justify-center gap-2 ${
                deviceInfo ? "btn-secondary" : "btn-primary"
              }`}
            >
              <span>
                {deviceInfo ? "Manage Device" : "Authorize Device"}
              </span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
