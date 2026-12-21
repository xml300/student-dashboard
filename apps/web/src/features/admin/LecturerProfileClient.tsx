import React from "react";
import Link from "@/components/Link";
import {
  Mail,
  Calendar,
  BookOpen,
  Smartphone,
  Users,
  Clock,
  ArrowRight,
  Settings,
} from "lucide-react";
import {
  SectionHeader,
  AvatarMonogram,
  KpiStrip,
  StatusBadge,
  EmptyState,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";

export interface ProfilePayload {
  id: number;
  name: string;
  email: string;
  roleId: number;
  isAdmin: boolean;
  department: string;
  joinDate: string;
  primaryCount: number;
  secondaryCount: number;
  devicesCount: number;
  courses: Array<{
    code: string;
    name: string;
    status: string;
  }>;
  recentSessions: Array<{
    id: number;
    courseCode: string;
    courseName: string;
    date: string;
    attendees: number;
    totalStudents: number;
    ratePct: number;
  }>;
}

export default function LecturerProfileClient({
  profile,
}: {
  profile: ProfilePayload;
}) {
  const showSessions = MODULES.attendance || MODULES.schedule;

  const kpiItems: KpiStripItem[] = [];
  if (MODULES.courses) {
    kpiItems.push({
      label: profile.isAdmin ? "Campus Courses" : "Assigned Courses",
      value: profile.primaryCount,
      context: profile.isAdmin ? "Across all departments" : "Active teaching load",
      icon: <BookOpen />,
      href: "/admin/courses",
    });
  }
  if (showSessions) {
    kpiItems.push({
      label: profile.isAdmin ? "Registered Students" : "Recent Sessions",
      value: profile.secondaryCount,
      context: profile.isAdmin ? "Campus-wide roster" : "Across your modules",
      icon: <Users />,
    });
  }
  if (MODULES.devices) {
    kpiItems.push({
      label: profile.isAdmin ? "Campus Devices" : "Authorized Devices",
      value: profile.devicesCount,
      context: profile.isAdmin ? "Registered terminals" : "Linked to your account",
      icon: <Smartphone />,
      href: "/admin/devices",
    });
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={profile.isAdmin ? "Campus Admin · Account Sheet" : "Staff Portal · Account Sheet"}
        folio={`ACCT #${profile.id}`}
        title={profile.isAdmin ? "Campus Administrator Profile" : "Faculty Profile"}
        subtitle={
          profile.isAdmin
            ? "Governance credentials and account overview."
            : "Account credentials and faculty portal overview."
        }
        actions={
          <Link href="/admin/settings" className="btn-secondary min-h-[44px]">
            <Settings className="h-4 w-4" />
            Portal Settings
          </Link>
        }
      />

      {/* Identity Sheet */}
      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <AvatarMonogram
            name={profile.name}
            size="xl"
            tone={profile.isAdmin ? "neutral" : "secondary"}
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-medium text-foreground truncate">
                {profile.name}
              </h2>
            </div>
            <p className="text-sm text-muted-foreground">{profile.department}</p>
            <div className="space-y-1 text-xs text-muted-foreground font-mono-tabular">
              {profile.email && (
                <div className="flex items-center gap-1.5 break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>{profile.email}</span>
                </div>
              )}
              <div className="flex items-center gap-2 flex-nowrap whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  Joined {profile.joinDate}
                </span>
                <span aria-hidden="true">·</span>
                <span>ID #{profile.id}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {kpiItems.length > 0 && <KpiStrip items={kpiItems} />}

      {(MODULES.courses || showSessions) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Courses List */}
          {MODULES.courses && (
            <section className="ledger-surface overflow-hidden">
              <div className="px-5 py-3 border-b border-border bg-surface-muted/40 flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-foreground">
                  {profile.isAdmin ? "Campus Courses" : "Assigned Courses"}
                </h3>
                <Link
                  href="/admin/courses"
                  className="inline-flex min-h-[44px] items-center px-2 -mr-2 text-xs font-medium text-primary hover:underline"
                >
                  View all
                </Link>
              </div>

              {profile.courses.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    icon={<BookOpen />}
                    title="No courses linked"
                    description="Courses assigned to your scope will appear here."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {profile.courses.map((course) => (
                    <li
                      key={course.code}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-[11px] font-medium text-primary">
                          {course.code}
                        </div>
                        <p className="text-sm font-medium text-foreground line-clamp-2 leading-snug">
                          {course.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={course.status} size="sm" />
                        <Link
                          href={`/admin/courses/${encodeURIComponent(course.code)}`}
                          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-primary hover:bg-primary-soft rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          aria-label={`Open ${course.code}`}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Recent Sessions */}
          {showSessions && (
            <section className="ledger-surface overflow-hidden">
              <div className="px-5 py-3 border-b border-border bg-surface-muted/40 flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-foreground">
                  Recent Sessions
                </h3>
                {MODULES.schedule && (
                  <Link
                    href="/admin/schedule"
                    className="inline-flex min-h-[44px] items-center px-2 -mr-2 text-xs font-medium text-primary hover:underline"
                  >
                    Schedule
                  </Link>
                )}
              </div>

              {profile.recentSessions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    icon={<Clock />}
                    title="No recent sessions"
                    description="Recorded lecture sessions will appear here."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {profile.recentSessions.map((session) => (
                    <li
                      key={session.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {session.courseCode} · {session.courseName}
                        </p>
                        <p className="font-mono-tabular text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>{session.date}</span>
                          {MODULES.attendance && (
                            <>
                              <span>·</span>
                              <span>
                                {session.attendees}/{session.totalStudents} present
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      {MODULES.attendance && (
                        <StatusBadge
                          status={
                            session.totalStudents === 0
                              ? "inactive"
                              : session.ratePct >= 75
                                ? "present"
                                : session.ratePct >= 50
                                  ? "late"
                                  : "absent"
                          }
                          label={
                            session.totalStudents > 0
                              ? `${session.ratePct}%`
                              : "No data"
                          }
                          size="sm"
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
