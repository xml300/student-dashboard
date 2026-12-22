import { useState } from "react";
import Link from "@/components/Link";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BookOpen, CheckCircle2, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Slot } from "@/hooks/useSlots";
import { StatusBadge } from "@/components/CivicPrimitives";

export interface ClaimableCourseItem {
  code: string;
  name: string;
  unit: number;
  semester: number;
  status: string;
  enrolledCount: number;
}

interface StaffCourseClaimPanelProps {
  courses: ClaimableCourseItem[];
  canSelfAssign: boolean;
}

export default function StaffCourseClaimPanel({
  courses,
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

  return (
    <div className="space-y-6">
      <Slot name="courses.admin.claim.badges" context={{}} />

      <section className="rounded-[8px] border border-border bg-surface overflow-hidden">
        <div className="border-b border-border px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
              Available Campus Courses
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Assign a course from the catalog to add it to your teaching load.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-muted-foreground">
            {courses.length} catalog {courses.length === 1 ? "course" : "courses"}
          </span>
        </div>

        {error ? (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 flex items-start gap-2 rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3.5 py-2.5 text-xs text-status-absent"
          >
            <AlertCircle
              className="h-4 w-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        ) : null}

        {courses.length === 0 ? (
          <div className="p-6 text-center space-y-2 ledger-ruled">
            <BookOpen
              className="mx-auto h-6 w-6 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="font-display text-lg font-medium text-foreground">
              No courses available in the registry
            </p>
            <p className="text-sm text-muted-foreground">
              Contact the academic registry administrator to publish courses for
              this term.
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
                  <div className="min-w-0 flex-1 space-y-1.5">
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
                    <p className="font-mono-tabular text-[11px] text-muted-foreground">
                      {course.enrolledCount} enrolled
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isClaimed ? (
                      <Link
                        href={`/admin/courses/${course.code}`}
                        className="btn-secondary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-medium"
                      >
                        <CheckCircle2
                          className="h-4 w-4 text-status-present"
                          aria-hidden="true"
                        />
                        <span>Open Course</span>
                      </Link>
                    ) : canSelfAssign ? (
                      <button
                        type="button"
                        onClick={() => void handleClaim(course.code)}
                        disabled={isBusy}
                        className="btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-medium disabled:opacity-60 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isBusy ? "Assigning…" : "Assign to My Load"}
                        </span>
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
