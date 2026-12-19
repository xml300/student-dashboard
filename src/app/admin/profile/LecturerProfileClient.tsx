"use client";

import React from "react";
import Link from "next/link";
import {
  EnvelopeIcon,
  PhoneIcon,
  BuildingLibraryIcon,
  CalendarIcon,
  BookOpenIcon,
  DevicePhoneMobileIcon,
  ClockIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/outline";
import { Session, Course } from "@/types/data";

interface Lecture {
  id: number;
  name: string;
  department: string;
  email: string;
  phone: string;
  joinDate: string;
  profileImage: string;
  courses: Course[];
  devices: number;
  recentSessions: Session[];
}

export default function LecturerProfileClient({
  initialLecturer,
}: {
  initialLecturer: Lecture;
}) {
  const initials = (initialLecturer.name || "AD")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Lecturer Profile
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Account details, assigned academic courses, and recent lecture sessions.
        </p>
      </div>

      {/* Hero Profile Card */}
      <div className="admin-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-primary-accent/15 text-primary-accent font-mono text-xl font-bold flex items-center justify-center shrink-0 border border-primary-accent/20">
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">{initialLecturer.name}</h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-accent/10 text-primary-accent">
                {initialLecturer.department || "Faculty"}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <EnvelopeIcon className="h-4 w-4" />
                {initialLecturer.email}
              </span>
              {initialLecturer.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon className="h-4 w-4" />
                  {initialLecturer.phone}
                </span>
              )}
              {initialLecturer.joinDate && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="h-4 w-4" />
                  Joined {initialLecturer.joinDate}
                </span>
              )}
            </div>
          </div>
        </div>

        <Link
          href="/admin/settings"
          className="btn-secondary self-start md:self-center text-xs"
        >
          Portal Settings
        </Link>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="admin-card p-5 flex items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center shrink-0">
            <BookOpenIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-foreground tabular-nums">
              {initialLecturer.courses?.length ?? 0}
            </div>
            <div className="text-xs text-muted-foreground">Assigned Courses</div>
          </div>
        </div>

        <div className="admin-card p-5 flex items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <DevicePhoneMobileIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-foreground tabular-nums">
              {initialLecturer.devices ?? 0}
            </div>
            <div className="text-xs text-muted-foreground">Authorized Devices</div>
          </div>
        </div>

        <div className="admin-card p-5 flex items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-secondary-accent/10 text-secondary-accent flex items-center justify-center shrink-0">
            <BuildingLibraryIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-foreground tabular-nums">
              {initialLecturer.recentSessions?.length ?? 0}
            </div>
            <div className="text-xs text-muted-foreground">Recent Sessions</div>
          </div>
        </div>
      </div>

      {/* Courses & Recent Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="admin-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-color flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Assigned Courses</h3>
            <Link
              href="/admin/courses"
              className="text-xs font-medium text-primary-accent hover:underline"
            >
              View all
            </Link>
          </div>
          <ul className="divide-y divide-border-color">
            {initialLecturer.courses && initialLecturer.courses.length > 0 ? (
              initialLecturer.courses.map((course) => (
                <li
                  key={course.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-subtle/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {course.name || course.title}
                    </p>
                    <p className="text-xs font-mono text-muted-foreground">{course.id}</p>
                  </div>
                  <Link
                    href={`/admin/courses/${course.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary-accent hover:underline shrink-0"
                  >
                    Open
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </li>
              ))
            ) : (
              <li className="p-8 text-center text-xs text-muted-foreground">
                No courses currently assigned.
              </li>
            )}
          </ul>
        </div>

        <div className="admin-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-color flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Recent Sessions</h3>
            <Link
              href="/admin/schedule"
              className="text-xs font-medium text-primary-accent hover:underline"
            >
              Schedule
            </Link>
          </div>
          <ul className="divide-y divide-border-color">
            {initialLecturer.recentSessions && initialLecturer.recentSessions.length > 0 ? (
              initialLecturer.recentSessions.map((session, idx) => (
                <li
                  key={session.id ?? idx}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      Session #{session.id}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <ClockIcon className="h-3.5 w-3.5" />
                      <span>{session.date}</span>
                      <span>·</span>
                      <span className="font-mono">
                        {session.attendees}/{session.totalStudents} present
                      </span>
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold ${
                      session.rate >= 75
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {Math.round(session.rate)}%
                  </span>
                </li>
              ))
            ) : (
              <li className="p-8 text-center text-xs text-muted-foreground">
                No recent sessions recorded.
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
