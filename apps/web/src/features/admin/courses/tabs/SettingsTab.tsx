import React from "react";
import Link from "@/components/Link";
import { ShieldCheck, Info, FileBarChart2, CalendarClock } from "lucide-react";
import type { CourseDisplay } from "@attendiq/shared";
import { StatusBadge } from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";

const SettingsTab = ({ course }: { course: CourseDisplay }) => {
  const courseCode = encodeURIComponent(course.courseCode || "");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Course Registry Metadata Sheet */}
        <section className="ledger-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-border bg-surface-muted/40 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-medium text-foreground">
                Course Registry Record
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Authoritative metadata synced from the academic curriculum database.
              </p>
            </div>
            <StatusBadge status={course.status} size="sm" />
          </div>

          <dl className="divide-y divide-border text-sm">
            <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
              <dt className="text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Course Code
              </dt>
              <dd className="sm:col-span-2 font-mono-tabular font-medium text-primary">
                {course.courseCode}
              </dd>
            </div>
            <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
              <dt className="text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Course Title
              </dt>
              <dd className="sm:col-span-2 font-medium text-foreground">
                {course.courseName}
              </dd>
            </div>
            <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
              <dt className="text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Credit Units
              </dt>
              <dd className="sm:col-span-2 font-mono-tabular text-foreground">
                {course.courseUnit} units
              </dd>
            </div>
            <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
              <dt className="text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Semester
              </dt>
              <dd className="sm:col-span-2 font-mono-tabular text-foreground">
                Semester {course.semester}
              </dd>
            </div>
            <div className="px-5 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
              <dt className="text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Description
              </dt>
              <dd className="sm:col-span-2 text-muted-foreground leading-relaxed">
                {course.courseDesc || "No description recorded in the registry."}
              </dd>
            </div>
          </dl>
        </section>

        {/* Attendance Policy Sheet */}
        <section className="ledger-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-medium text-foreground">
                Attendance Compliance Policy
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Institutional thresholds applied to every lecture session and report export for{" "}
                <span className="font-mono-tabular text-foreground">{course.courseCode}</span>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-[6px] border border-border bg-surface-muted/40 p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Minimum Mandate
              </div>
              <div className="font-sans tabular-nums text-xl font-semibold text-foreground mt-1">
                75%
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Exam eligibility floor</p>
            </div>
            <div className="rounded-[6px] border border-border bg-surface-muted/40 p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Late Grace Window
              </div>
              <div className="font-sans tabular-nums text-xl font-semibold text-foreground mt-1">
                10 min
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">After session start</p>
            </div>
            <div className="rounded-[6px] border border-border bg-surface-muted/40 p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted-foreground">
                Verification Mode
              </div>
              <div className="font-sans text-xl font-semibold text-foreground mt-1">
                BLE
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Authorized hardware</p>
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="ledger-surface p-5 space-y-3">
          <div className="flex items-start gap-2.5 text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs leading-relaxed">
              Curriculum edits and course archival are governed by the Registrar&apos;s Office
              to preserve historical attendance audit integrity.
            </p>
          </div>
          <div className="pt-2 border-t border-border flex flex-col gap-2">
            {MODULES.reports && (
              <Link
                href={`/admin/attendance-reports?courseId=${courseCode}`}
                className="btn-secondary w-full min-h-[44px] text-xs"
              >
                <FileBarChart2 className="h-4 w-4" />
                Open Attendance Reports
              </Link>
            )}
            <Link
              href={`/admin/courses/${courseCode}/sessions`}
              className="btn-secondary w-full min-h-[44px] text-xs"
            >
              <CalendarClock className="h-4 w-4" />
              Inspect Session History
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default SettingsTab;
