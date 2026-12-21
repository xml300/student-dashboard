import { useState } from "react";
import Link from "@/components/Link";
import {
  ArrowLeft,
  ChevronRight,
  Users,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  UserCheck,
} from "lucide-react";
import type { CourseDisplay } from "@attendiq/shared";
import {
  KpiStrip,
  StatusBadge,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";
import OverviewTab from "./tabs/OverviewTab";
import SessionsTab from "./tabs/SessionsTab";
import StudentsTab from "./tabs/StudentsTab";
import SettingsTab from "./tabs/SettingsTab";

export interface CourseStudentRow {
  studentId: number;
  username: string;
  matricNo: string;
  attendedCount: number;
  totalSessions: number;
  attendanceRate: number;
}

export interface CourseDetailPayload extends CourseDisplay {
  lecturerName: string;
  studentStats: CourseStudentRow[];
  isAdmin: boolean;
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "sessions", label: "Sessions" },
  { id: "students", label: "Students" },
  { id: "settings", label: "Settings" },
] as const;

export default function CourseDetailClient({
  course,
}: {
  course: CourseDetailPayload;
}) {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["id"]>("overview");

  const students = Array.isArray(course.students) ? course.students : [];
  const recentSessions = Array.isArray(course.recentSessions) ? course.recentSessions : [];
  const ratePct = Math.round((Number(course.attendanceRate) || 0) * 100);

  const kpiItems: KpiStripItem[] = [
    {
      label: "Enrolled Students",
      value: students.length,
      context: "Registered in this module",
      icon: <Users />,
    },
    ...(MODULES.attendance
      ? [
          {
            label: "Recorded Sessions",
            value: recentSessions.length,
            context: course.lastAttendance
              ? `Last: ${course.lastAttendance}`
              : "No sessions yet",
            icon: <CalendarClock />,
          },
          {
            label: "Average Attendance",
            value: recentSessions.length > 0 ? `${ratePct}%` : "—",
            tone: (recentSessions.length === 0
              ? "default"
              : ratePct >= 75
                ? "present"
                : ratePct >= 50
                  ? "late"
                  : "absent") as "default" | "present" | "late" | "absent",
            context: "Across all course sessions",
            icon: <CheckCircle2 />,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Breadcrumb (desktop only; mobile uses top-bar back button) */}
      <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] hover:text-primary ledger-motion"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Courses
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        <span className="font-mono-tabular font-medium text-foreground truncate">
          {course.courseCode}
        </span>
      </nav>

      {/* Course Header Sheet */}
      <section className="ledger-surface overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular text-xs font-medium text-primary px-2 py-0.5 rounded-[4px] bg-primary-soft border border-primary/20">
                {course.courseCode}
              </span>
              <StatusBadge status={course.status} size="sm" />
              <span className="font-mono-tabular text-xs text-muted-foreground">
                {course.courseUnit} units · Semester {course.semester}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground leading-tight">
              {course.courseName}
            </h1>
            {course.courseDesc && (
              <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                {course.courseDesc}
              </p>
            )}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
              <UserCheck className="h-3.5 w-3.5 shrink-0 opacity-70" />
              {course.lecturerName === "Unassigned" ? (
                <span className="inline-flex items-center rounded-[4px] border border-status-late/25 bg-status-late-soft px-2 py-0.5 text-[11px] font-medium text-status-late">
                  Instructor: Unassigned
                </span>
              ) : (
                <span>
                  Instructor:{" "}
                  <span className="font-medium text-foreground">{course.lecturerName}</span>
                </span>
              )}
            </div>
          </div>

          {(MODULES.attendance || MODULES.reports) && (
            <div className="hidden md:flex flex-wrap items-center gap-2 shrink-0">
              {MODULES.attendance && (
                <Link
                  href={`/admin/courses/${encodeURIComponent(course.courseCode)}/attendance`}
                  className="btn-primary min-h-[44px]"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  {course.isAdmin ? "Audit Attendance Roll" : "Take Attendance"}
                </Link>
              )}
              {MODULES.reports && (
                <Link
                  href={`/admin/attendance-reports?courseId=${encodeURIComponent(course.courseCode)}`}
                  className="btn-secondary min-h-[44px]"
                >
                  Reports
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Course workspace sections"
          className="flex items-center gap-0.5 sm:gap-1 border-t border-border bg-surface-muted/40 px-1.5 sm:px-4 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const count =
              tab.id === "sessions"
                ? recentSessions.length
                : tab.id === "students"
                  ? students.length
                  : null;
            return (
              <button
                key={tab.id}
                id={`course-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`course-tabpanel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-2.5 sm:px-4 text-xs sm:text-sm font-medium border-b-2 ledger-motion whitespace-nowrap cursor-pointer inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                  active
                    ? "border-primary text-primary bg-surface"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <KpiStrip items={kpiItems} />

      {/* Active Tab Content */}
      <div
        id={`course-tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`course-tab-${activeTab}`}
        className="pb-16 md:pb-0"
      >
        {activeTab === "overview" && <OverviewTab course={course} isAdmin={course.isAdmin} />}
        {activeTab === "sessions" && <SessionsTab course={course} />}
        {activeTab === "students" && <StudentsTab course={course} studentStats={course.studentStats} />}
        {activeTab === "settings" && <SettingsTab course={course} />}
      </div>

      {/* Compact Sticky Mobile Action Pill docked above bottom tab bar */}
      {(MODULES.attendance || MODULES.reports) && (
        <div className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 md:hidden pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 rounded-[8px] border border-border-strong bg-surface/95 backdrop-blur-sm p-1.5 shadow-lg">
            {MODULES.attendance && (
              <Link
                href={`/admin/courses/${encodeURIComponent(course.courseCode)}/attendance`}
                className="btn-primary flex-1 min-h-[44px] text-xs"
              >
                <ClipboardCheck className="h-4 w-4" />
                {course.isAdmin ? "Audit Attendance Roll" : "Take Attendance"}
              </Link>
            )}
            {MODULES.reports && (
              <Link
                href={`/admin/attendance-reports?courseId=${encodeURIComponent(course.courseCode)}`}
                className="btn-secondary min-h-[44px] px-3 text-xs shrink-0"
              >
                Reports
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
