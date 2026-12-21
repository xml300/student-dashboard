import React, { useState } from "react";
import Link from "@/components/Link";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Smartphone,
} from "lucide-react";
import { api } from "@/lib/api";
import { MODULES } from "@/lib/features";
import { ComplianceBar, StatusBadge } from "@/components/CivicPrimitives";
import { cn } from "@/lib/utils";

export interface ClaimableCourseItem {
  code: string;
  name: string;
  unit: number;
  semester: number;
  status: string;
  enrolledCount: number;
  sessionsCount: number;
  attendanceRate: number | null;
}

interface StaffCourseClaimPanelProps {
  courses: ClaimableCourseItem[];
  deviceCount: number;
  canSelfAssign: boolean;
}

export default function StaffCourseClaimPanel({
  courses,
  deviceCount,
  canSelfAssign,
}: StaffCourseClaimPanelProps) {
  const navigate = useNavigate();
  const [claimingCode, setClaimingCode] = useState<string | null>(null);
  const [claimedCodes, setClaimedCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleClaim = async (courseCode: string) => {
    setError(null);
    setClaimingCode(courseCode);
    try {
      await api.post("/admin/courses/assign", { courseId: courseCode });
      setClaimedCodes((prev) =>
        prev.includes(courseCode) ? prev : [...prev, courseCode]
      );
      navigate(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to assign ${courseCode} right now.`
      );
    } finally {
      setClaimingCode(null);
    }
  };

  const hasClaimed = claimedCodes.length > 0;

  return (
    <div className="space-y-6">
      {/* 3-Step Teaching Readiness Checklist */}
      <section
        aria-label="Faculty teaching setup checklist"
        className="rounded-[8px] border border-border bg-surface overflow-hidden"
      >
        <div className="border-b border-border bg-surface-muted/50 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-mono-tabular text-[11px] uppercase text-primary font-medium">
              Faculty Onboarding · 3-Step Setup
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-foreground mt-0.5">
              Prepare Your Teaching Load
            </h2>
          </div>
          <p className="text-xs text-muted-foreground max-w-sm">
            Claim one or more university modules below to unlock live attendance rolls, course trends, and student insights.
          </p>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
          <li className="p-4 sm:p-5 flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border font-mono-tabular text-xs font-medium",
                deviceCount > 0
                  ? "bg-status-present-soft text-status-present border-status-present/25"
                  : "bg-surface-muted text-muted-foreground border-border"
              )}
            >
              {deviceCount > 0 ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : "1"}
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-medium text-foreground">
                  Faculty Hardware Verified
                </p>
                <StatusBadge
                  status={deviceCount > 0 ? "authorized" : "pending"}
                  label={deviceCount > 0 ? `${deviceCount} ready` : "Action needed"}
                  size="sm"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {deviceCount > 0
                  ? "Your account has authorized hardware ready for classroom check-ins."
                  : "Register a phone or laptop to host classroom verification sessions."}
              </p>
              {MODULES.devices && (
                <Link
                  href="/admin/devices"
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manage devices</span>
                </Link>
              )}
            </div>
          </li>

          <li className="p-4 sm:p-5 flex items-start gap-3 bg-primary-soft/35">
            <span
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border font-mono-tabular text-xs font-medium",
                hasClaimed
                  ? "bg-status-present-soft text-status-present border-status-present/25"
                  : "bg-primary text-primary-fg border-primary"
              )}
            >
              {hasClaimed ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : "2"}
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-medium text-foreground">
                  Claim Campus Modules
                </p>
                <StatusBadge
                  status={hasClaimed ? "present" : "pending"}
                  label={hasClaimed ? `${claimedCodes.length} claimed` : "Current step"}
                  size="sm"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Assign the courses you teach this term directly from the catalog below.
              </p>
            </div>
          </li>

          <li className="p-4 sm:p-5 flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface-muted font-mono-tabular text-xs font-medium text-muted-foreground">
              3
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-medium text-foreground">
                  Launch Live Roll
                </p>
                <StatusBadge status="scheduled" label="Next" size="sm" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Start verified classroom sessions, track student attendance, and export reports.
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unlocks after module assignment</span>
              </span>
            </div>
          </li>
        </ol>
      </section>

      {/* Claimable Campus Modules Studio */}
      <section className="rounded-[8px] border border-border bg-surface overflow-hidden">
        <div className="border-b border-border px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
              Available Campus Modules
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              One-click assignment binds a module to your teaching portal and unlocks scoped analytics.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-muted-foreground">
            {courses.length} catalog {courses.length === 1 ? "module" : "modules"}
          </span>
        </div>

        {error ? (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 flex items-start gap-2 rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3.5 py-2.5 text-xs text-status-absent"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {courses.length === 0 ? (
          <div className="p-6 text-center space-y-2 ledger-ruled">
            <BookOpen className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="font-display text-lg font-medium text-foreground">
              No modules available in the registry
            </p>
            <p className="text-sm text-muted-foreground">
              Contact the academic registry administrator to publish courses for this term.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {courses.map((course) => {
              const isClaimed = claimedCodes.includes(course.code);
              const isBusy = claimingCode === course.code;

              return (
                <li
                  key={course.code}
                  className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-surface-muted/40 ledger-motion"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-tabular text-xs font-medium text-primary">
                        {course.code}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-muted-foreground">
                        {course.unit} units · Sem {course.semester}
                      </span>
                      <StatusBadge status={course.status} size="sm" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {course.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span className="font-mono-tabular text-[11px] text-muted-foreground">
                        {course.enrolledCount} enrolled · {course.sessionsCount} sessions
                      </span>
                      {course.attendanceRate !== null ? (
                        <div className="w-36 flex items-center gap-2">
                          <ComplianceBar
                            value={course.attendanceRate}
                            size="sm"
                          />
                          <span className="font-mono-tabular text-[11px] text-muted-foreground shrink-0">
                            {course.attendanceRate.toFixed(0)}%
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isClaimed ? (
                      <Link
                        href={`/admin/courses/${course.code}`}
                        className="btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-medium"
                      >
                        <CheckCircle2 className="h-4 w-4 text-status-present" aria-hidden="true" />
                        <span>Open Module</span>
                      </Link>
                    ) : canSelfAssign ? (
                      <button
                        type="button"
                        onClick={() => handleClaim(course.code)}
                        disabled={isBusy}
                        className="btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-medium disabled:opacity-60 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>{isBusy ? "Assigning…" : "Assign to My Load"}</span>
                      </button>
                    ) : (
                      <Link
                        href="/admin/courses"
                        className="btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center text-xs font-medium"
                      >
                        View Courses
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
