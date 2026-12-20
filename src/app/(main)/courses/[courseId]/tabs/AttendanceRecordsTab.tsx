import React from "react";
import { CalendarDays, Clock } from "lucide-react";
import { EmptyState, StatusBadge } from "@/components/CivicPrimitives";

export interface StudentAttendanceRecordItem {
  id: number;
  sessionId: number | null;
  dateLabel: string;
  timeLabel: string;
  durationLabel: string;
  status: "present" | "absent";
}

interface AttendanceRecordsTabProps {
  attendanceRecords: StudentAttendanceRecordItem[];
}

const AttendanceRecordsTab: React.FC<AttendanceRecordsTabProps> = ({
  attendanceRecords,
}) => {
  if (attendanceRecords.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="No attendance records yet"
        description="Your verified check-ins and missed lectures for this course will appear here."
      />
    );
  }

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-foreground">
          Your Attendance Ledger
        </h3>
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {attendanceRecords.length}{" "}
          {attendanceRecords.length === 1 ? "record" : "records"}
        </span>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-muted/60 text-left">
              <th className="py-3 px-5 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Session
              </th>
              <th className="py-3 px-5 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Date
              </th>
              <th className="py-3 px-5 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Time &amp; Duration
              </th>
              <th className="py-3 px-5 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground text-right">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {attendanceRecords.map((record) => (
              <tr
                key={record.id}
                className="hover:bg-surface-muted/40 ledger-motion"
              >
                <td className="py-3.5 px-5 font-mono-tabular text-xs text-muted-foreground">
                  {record.sessionId ? `#${record.sessionId}` : "—"}
                </td>
                <td className="py-3.5 px-5 font-mono-tabular text-xs font-medium text-foreground">
                  {record.dateLabel}
                </td>
                <td className="py-3.5 px-5 font-mono-tabular text-xs text-muted-foreground">
                  {record.timeLabel} · {record.durationLabel}
                </td>
                <td className="py-3.5 px-5 text-right">
                  <StatusBadge status={record.status} size="sm" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Rows */}
      <ul className="md:hidden divide-y divide-border">
        {attendanceRecords.map((record) => (
          <li
            key={record.id}
            className="px-4 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <p className="font-mono-tabular text-xs font-medium text-foreground">
                {record.dateLabel}
              </p>
              <p className="font-mono-tabular text-[11px] text-muted-foreground inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {record.timeLabel} · {record.durationLabel}
                </span>
              </p>
            </div>
            <StatusBadge status={record.status} size="sm" />
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AttendanceRecordsTab;
