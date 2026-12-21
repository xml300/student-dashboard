import React from "react";
import Link from "@/components/Link";
import { ArrowRight, CalendarDays, Radio } from "lucide-react";
import { EmptyState, StatusBadge } from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";

export interface CourseSessionTabItem {
  id: number;
  dateLabel: string;
  timeLabel: string;
  durationLabel: string;
  status: "live" | "scheduled" | "completed";
  myRecord: "present" | "absent" | null;
}

interface SessionsTabProps {
  sessions: CourseSessionTabItem[];
}

const SessionsTab: React.FC<SessionsTabProps> = ({ sessions }) => {
  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="No lecture sessions yet"
        description="Scheduled and completed sessions for this course will appear here."
      />
    );
  }

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-foreground">
          Course Sessions
        </h3>
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono-tabular text-xs font-medium text-foreground">
                  Session #{session.id}
                </span>
                <StatusBadge status={session.status} size="sm" />
                {MODULES.attendance && session.myRecord && (
                  <StatusBadge status={session.myRecord} size="sm" />
                )}
              </div>
              <p className="font-mono-tabular text-xs text-muted-foreground">
                {session.dateLabel} · {session.timeLabel} · {session.durationLabel}
              </p>
            </div>

            {MODULES.attendance && session.status === "live" && (
              <Link
                href={`/attendance/${session.id}`}
                className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs shrink-0"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Check In</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SessionsTab;
