import Link from "@/components/Link";
import { ArrowLeft, ChevronRight, Radio } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";
import OverviewTab, { type StudentCourseOverview } from "./tabs/OverviewTab";
import AttendanceRecordsTab, {
  type StudentAttendanceRecordItem,
} from "./tabs/AttendanceRecordsTab";
import StudentsTab, { type EnrolledStudentItem } from "./tabs/StudentsTab";
import SessionsTab, { type CourseSessionTabItem } from "./tabs/SessionsTab";

interface CourseDetailClientProps {
  course: StudentCourseOverview;
  attendanceRecords: StudentAttendanceRecordItem[];
  sessions: CourseSessionTabItem[];
  students: EnrolledStudentItem[];
  liveSessionId: number | null;
}

export default function CourseDetailClient({
  course,
  attendanceRecords,
  sessions,
  students,
  liveSessionId,
}: CourseDetailClientProps) {
  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Course breadcrumb"
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link
          href="/courses"
          className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-foreground ledger-motion"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Courses</span>
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-border-strong" aria-hidden="true" />
        <span className="font-mono-tabular font-medium text-foreground">
          {course.courseCode}
        </span>
      </nav>

      {/* Course Header */}
      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center px-2 py-1 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20 leading-none">
              {course.courseCode}
            </span>
            <StatusBadge
              status={MODULES.attendance && liveSessionId ? "live" : course.status}
              size="sm"
            />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {course.semesterLabel} · {course.courseUnit}{" "}
              {course.courseUnit === 1 ? "Unit" : "Units"}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            {course.courseName}
          </h1>
        </div>

        {MODULES.attendance && liveSessionId && (
          <Link
            href={`/attendance/${liveSessionId}`}
            className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 shrink-0"
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Check In Now</span>
          </Link>
        )}
      </section>

      {/* Accessible Responsive Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
          <TabsTrigger value="overview" className="min-h-[44px] shrink-0">
            Overview
          </TabsTrigger>
          {MODULES.attendance && (
            <TabsTrigger value="attendance" className="min-h-[44px] shrink-0">
              Attendance ({attendanceRecords.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="sessions" className="min-h-[44px] shrink-0">
            Sessions ({sessions.length})
          </TabsTrigger>
          <TabsTrigger value="students" className="min-h-[44px] shrink-0">
            Students ({students.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab course={course} />
        </TabsContent>
        {MODULES.attendance && (
          <TabsContent value="attendance">
            <AttendanceRecordsTab attendanceRecords={attendanceRecords} />
          </TabsContent>
        )}
        <TabsContent value="sessions">
          <SessionsTab sessions={sessions} />
        </TabsContent>
        <TabsContent value="students">
          <StudentsTab students={students} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
