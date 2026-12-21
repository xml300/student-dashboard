import React from "react";
import { ShieldCheck } from "lucide-react";
import { Course } from "@attendiq/shared";

const SettingsTab = ({ course }: { course: Course }) => {
  return (
    <section className="ledger-surface p-5 sm:p-6 space-y-5 max-w-2xl">
      <div>
        <h3 className="font-display text-lg font-medium text-foreground">
          Course Information
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Module details are managed by academic staff.
        </p>
      </div>

      <dl className="divide-y divide-border rounded-[6px] border border-border overflow-hidden text-sm">
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-surface">
          <dt className="text-muted-foreground">Course Title</dt>
          <dd className="font-medium text-foreground text-right">
            {course.title || course.name}
          </dd>
        </div>
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-surface">
          <dt className="text-muted-foreground">Course Code</dt>
          <dd className="font-mono-tabular font-medium text-foreground">
            {course.id}
          </dd>
        </div>
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-surface">
          <dt className="text-muted-foreground">Semester</dt>
          <dd className="font-mono-tabular text-foreground">
            {course.semester}
          </dd>
        </div>
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-surface">
          <dt className="text-muted-foreground">Credit Units</dt>
          <dd className="font-mono-tabular text-foreground">
            {course.credits}
          </dd>
        </div>
      </dl>

      <div className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck
          className="h-4 w-4 text-status-verified shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <span>
          Contact your course lecturer or campus administrator to request
          enrollment or metadata changes.
        </span>
      </div>
    </section>
  );
};

export default SettingsTab;
