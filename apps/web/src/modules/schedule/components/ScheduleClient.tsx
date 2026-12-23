import { useMemo, useState } from "react";
import Link from "@/components/Link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  Radio,
} from "lucide-react";
import {
  EmptyState,
  KpiStrip,
  LedgerRow,
  SectionHeader,
  StatusBadge,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import { useSlotRegistry } from "@/hooks/useSlots";

export interface ScheduleSessionItem {
  id: number;
  courseCode: string;
  courseName: string;
  startedAtIso: string | null;
  dateLabel: string;
  timeLabel: string;
  dayBucket: string;
  durationLabel: string;
  status: "live" | "scheduled" | "completed";
  myRecord: "present" | "absent" | null;
}

interface ScheduleClientProps {
  sessions: ScheduleSessionItem[];
  enrolledCourseCount: number;
}

export default function ScheduleClient({
  sessions,
  enrolledCourseCount,
}: ScheduleClientProps) {
  const { isEnabled } = useSlotRegistry();
  const hasCourses = isEnabled("courses");
  const hasAttendance = isEnabled("attendance");
  const [filter, setFilter] = useState<
    "all" | "live" | "scheduled" | "completed"
  >("all");

  const counts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let completed = 0;
    for (const s of sessions) {
      if (s.status === "live") live++;
      else if (s.status === "scheduled") scheduled++;
      else completed++;
    }
    return { live, scheduled, completed };
  }, [sessions]);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? sessions
        : sessions.filter((s) => s.status === filter),
    [sessions, filter]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, ScheduleSessionItem[]>();
    for (const item of filtered) {
      const existing = map.get(item.dayBucket) ?? [];
      existing.push(item);
      map.set(item.dayBucket, existing);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const kpiItems: KpiStripItem[] = [
    ...(hasCourses
      ? [
          {
            label: "Enrolled Modules",
            value: enrolledCourseCount,
            tone: "primary" as const,
            icon: <BookOpen className="h-4 w-4" />,
            context: "Active courses on timetable",
            href: "/courses",
          },
        ]
      : []),
    {
      label: "Live Now",
      value: counts.live,
      tone: counts.live > 0 ? "present" : "default",
      icon: <Radio className="h-4 w-4" />,
      context:
        counts.live > 0
          ? "Open for beacon check-in"
          : "No active session right now",
    },
    {
      label: "Upcoming",
      value: counts.scheduled,
      tone: "verified",
      icon: <CalendarDays className="h-4 w-4" />,
      context: "Scheduled lecture windows",
    },
    {
      label: "Completed",
      value: counts.completed,
      tone: "default",
      icon: <Clock className="h-4 w-4" />,
      context: "Logged historical sessions",
    },
  ];

  return (
    <div className="space-y-5 md:space-y-6">
      <SectionHeader
        eyebrow="Term Timetable"
        title="Schedule"
        subtitle="Chronological lecture sessions for your enrolled courses, grouped by date."
        headingLevel="h1"
        bordered
        actions={
          hasCourses ? (
            <Link
              href="/courses"
              className="btn-secondary inline-flex min-h-[44px] items-center gap-2"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>My Courses</span>
            </Link>
          ) : undefined
        }
      />

      <KpiStrip items={kpiItems} />

      {/* Filter Bar */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Filter schedule sessions"
      >
        {(
          [
            { id: "all", label: `All (${sessions.length})` },
            { id: "live", label: `Live (${counts.live})` },
            { id: "scheduled", label: `Upcoming (${counts.scheduled})` },
            { id: "completed", label: `Completed (${counts.completed})` },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex min-h-[44px] items-center px-2.5 sm:px-3.5 py-2 rounded-[6px] text-xs font-medium border whitespace-nowrap ledger-motion cursor-pointer ${
                active
                  ? "bg-primary-soft border-primary/30 text-primary"
                  : "bg-surface border-border text-muted-foreground hover:text-foreground hover:bg-surface-muted"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Grouped Pocket Timetable (compact LedgerRow on mobile, crisp rows on desktop) */}
      {grouped.length > 0 ? (
        <div className="space-y-4 sm:space-y-5">
          {grouped.map(([day, items]) => (
            <section key={day} className="ledger-surface overflow-hidden">
              <div className="px-4 sm:px-5 py-2.5 bg-surface-muted border-b border-border flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-medium text-foreground">
                  {day}
                </h2>
                <span className="font-mono-tabular text-xs text-muted-foreground">
                  {items.length} {items.length === 1 ? "session" : "sessions"}
                </span>
              </div>

              {/* Mobile Compact Pocket-Timetable LedgerRow (< md) */}
              <div className="md:hidden divide-y divide-border">
                {items.map((session) => {
                  const rowStatus =
                    (hasAttendance ? session.myRecord : null) ??
                    session.status;
                  const targetHref =
                    hasAttendance && session.status === "live"
                      ? `/attendance/${session.id}`
                      : hasCourses
                        ? `/courses/${session.courseCode}`
                        : undefined;
                  return (
                    <LedgerRow
                      key={session.id}
                      code={session.courseCode}
                      title={session.courseName}
                      meta={`${session.dateLabel} · ${session.timeLabel} UTC · ${session.durationLabel}`}
                      status={rowStatus}
                      statusLabel={
                        hasAttendance && session.status === "live"
                          ? "Live · Check In"
                          : undefined
                      }
                      href={targetHref}
                    />
                  );
                })}
              </div>

              {/* Desktop Spacious Rows (>= md) */}
              <ul className="hidden md:block divide-y divide-border">
                {items.map((session) => (
                  <li
                    key={session.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-surface-muted/40 ledger-motion"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="font-mono-tabular text-xs text-muted-foreground w-36 shrink-0">
                        <span className="text-foreground font-medium block">
                          {session.timeLabel} UTC
                        </span>
                        <span className="block">
                          {session.dateLabel} · {session.durationLabel}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-0.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-tabular text-[11px] font-medium px-1.5 py-0.5 rounded-[4px] border border-primary/20 bg-primary-soft text-primary">
                            {session.courseCode}
                          </span>
                          <StatusBadge status={session.status} size="sm" />
                          {hasAttendance && session.myRecord && (
                            <StatusBadge status={session.myRecord} size="sm" />
                          )}
                        </div>
                        {hasCourses ? (
                          <Link
                            href={`/courses/${session.courseCode}`}
                            className="flex min-h-[44px] items-center font-display text-base font-medium text-foreground hover:text-primary ledger-motion"
                          >
                            <span className="line-clamp-1 leading-snug">
                              {session.courseName}
                            </span>
                          </Link>
                        ) : (
                          <div className="flex min-h-[44px] items-center font-display text-base font-medium text-foreground">
                            <span className="line-clamp-1 leading-snug">
                              {session.courseName}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasAttendance && session.status === "live" ? (
                        <Link
                          href={`/attendance/${session.id}`}
                          className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs"
                        >
                          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Check In</span>
                        </Link>
                      ) : hasCourses ? (
                        <Link
                          href={`/courses/${session.courseCode}`}
                          className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs"
                        >
                          <span>Course</span>
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title={
            filter === "all"
              ? "No scheduled sessions yet"
              : `No ${filter} sessions`
          }
          description={
            enrolledCourseCount === 0
              ? "Enroll in a course to see its lecture timetable and check-in windows."
              : filter === "all"
                ? "Lecture sessions created by your lecturers will appear on this timeline."
                : "Try switching the filter to view other sessions."
          }
          action={
            hasCourses && enrolledCourseCount === 0 ? (
              <Link
                href="/courses"
                className="btn-primary inline-flex min-h-[44px] items-center gap-2"
              >
                <span>Browse Courses</span>
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
