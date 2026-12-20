import React from "react";
import { CalendarDays, BarChart3, Users, BookOpen } from "lucide-react";
import { KpiStrip, type KpiStripItem } from "@/components/CivicPrimitives";

export interface StudentCourseOverview {
  courseCode: string;
  courseName: string;
  courseDesc: string;
  courseUnit: number;
  semesterLabel: string;
  status: string;
  students: number;
  attended: number;
  totalRecords: number;
  attendancePercent: number;
  lastSessionLabel: string;
  nextSessionLabel: string;
}

interface OverviewTabProps {
  course: StudentCourseOverview;
}

const OverviewTab: React.FC<OverviewTabProps> = ({ course }) => {
  const rateTone: KpiStripItem["tone"] =
    course.totalRecords === 0
      ? "default"
      : course.attendancePercent >= 75
        ? "present"
        : course.attendancePercent >= 50
          ? "late"
          : "absent";

  const items: KpiStripItem[] = [
    {
      label: "Your Attendance",
      value: `${course.attendancePercent}%`,
      tone: rateTone,
      delta: `${course.attended}/${course.totalRecords}`,
      context:
        course.totalRecords === 0
          ? "No recorded sessions yet"
          : course.attendancePercent >= 75
            ? "Meets 75% threshold"
            : "Below 75% threshold",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      label: "Next Session",
      value: course.nextSessionLabel === "None scheduled" ? "—" : course.nextSessionLabel,
      tone: "verified",
      context:
        course.nextSessionLabel === "None scheduled"
          ? "No upcoming window set"
          : "Scheduled lecture start",
      icon: <CalendarDays className="h-4 w-4" />,
    },
    {
      label: "Class Roster",
      value: course.students,
      tone: "primary",
      context: `${course.courseUnit} credit ${course.courseUnit === 1 ? "unit" : "units"} · ${course.semesterLabel}`,
      icon: <Users className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      <KpiStrip items={items} columns={3} />

      <section className="ledger-surface p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
          <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Course Overview</span>
        </div>
        <h3 className="font-display text-xl font-medium text-foreground">
          Module Description
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
          {course.courseDesc || "No description provided for this course."}
        </p>
        <div className="pt-3 border-t border-border flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground font-mono-tabular">
          <span>Code: {course.courseCode}</span>
          <span>Last session: {course.lastSessionLabel}</span>
          <span>Term: {course.semesterLabel}</span>
        </div>
      </section>
    </div>
  );
};

export default OverviewTab;
