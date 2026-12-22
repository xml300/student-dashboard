import { BarChart3 } from "lucide-react";
import Link from "@/components/Link";

export function CourseReportHeaderAction({ courseId }: { courseId: string }) {
  return (
    <Link
      href={`/admin/attendance-reports?course=${encodeURIComponent(courseId)}`}
      className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2"
    >
      <BarChart3 className="h-4 w-4" aria-hidden="true" />
      <span>View Report</span>
    </Link>
  );
}

export function CourseSettingsReportSection({
  courseId,
}: {
  courseId: string;
}) {
  return (
    <section className="ledger-surface p-5 sm:p-6 max-w-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 className="font-display text-base font-medium text-foreground">
          Course Analytics &amp; Export
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Open the full analytics report for {courseId} to export CSV, Excel, or
          PDF summaries.
        </p>
      </div>
      <Link
        href={`/admin/attendance-reports?course=${encodeURIComponent(courseId)}`}
        className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 shrink-0"
      >
        <BarChart3 className="h-4 w-4" aria-hidden="true" />
        <span>Open Reports</span>
      </Link>
    </section>
  );
}
