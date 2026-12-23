import { useSearchParams } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import {
  UserRole,
  type AdminReportByCourseGetResponse,
  type Course,
  type CourseItem,
} from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { EmptyState, SectionHeader } from "@/components/CivicPrimitives";
import LecturerReportContainer, {
  type AttendanceData,
  type Summary,
} from "@/modules/reports/components/lecturer/LecturerReportContainer";

export default function AdminReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const [searchParams] = useSearchParams();
  const requestedCourseId = searchParams.get("courseId") || undefined;

  const {
    data: rawCourses,
    loading: loadingCourses,
    error: coursesError,
    refetch: refetchCourses,
  } = useApi<CourseItem[]>(() => api.get<CourseItem[]>("admin/courses"), []);

  const courses: Course[] = (rawCourses ?? []).map((c) => ({
    id: c.code,
    title: c.name,
    name: c.name,
    description: c.desc,
    credits: c.unit,
    semester: c.semester,
    status: c.status,
  }));

  const selectedCourseId = requestedCourseId || courses[0]?.id;

  const {
    data: reportData,
    loading: loadingReport,
    error: reportError,
    refetch: refetchReport,
  } = useApi<AdminReportByCourseGetResponse>(
    () =>
      api.get<AdminReportByCourseGetResponse>(
        `admin/reports/${encodeURIComponent(selectedCourseId!)}`
      ),
    [selectedCourseId],
    Boolean(selectedCourseId)
  );

  const initialRecords: AttendanceData[] = (reportData?.records ?? []).map(
    (r) => ({
      date: r.date || "",
      studentName: r.studentName,
      studentId: r.studentId ?? 0,
      matricNo: r.matricNo,
      status: r.status,
      scheduledTime: r.scheduledTime || "",
      checkInTime: r.checkInTime || "",
      notes: r.notes || "",
    })
  );

  const rawSummary = reportData?.summary as
    | {
        studentsEnrolled?: number;
        sessionsHeld?: number;
        avgAttendance?: number;
        totalAbsences?: number;
      }
    | undefined;

  const initialSummary: Summary = {
    id: 0,
    totalStudents: rawSummary?.studentsEnrolled ?? 0,
    totalSessions: rawSummary?.sessionsHeld ?? 0,
    avgAttendance: rawSummary?.avgAttendance ?? 0,
    totalAbsences: rawSummary?.totalAbsences ?? 0,
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={
          isAdmin
            ? "Campus Admin · Analytics & Exports"
            : "Staff Portal · Course Reports"
        }
        title="Attendance Reports"
        subtitle="Inspect per-session attendance logs, visual trends, and student compliance breakdowns."
      />

      {loadingCourses || (selectedCourseId && loadingReport) ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
              />
            ))}
          </div>
          <div className="h-64 rounded-[8px] border border-border bg-surface animate-pulse" />
        </div>
      ) : coursesError || reportError ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Unable to load attendance report"
          description={coursesError || reportError || "Report data is unavailable."}
          action={
            <button
              type="button"
              onClick={() => {
                if (coursesError) void refetchCourses();
                if (reportError) void refetchReport();
              }}
              className="btn-secondary min-h-[44px]"
            >
              Retry
            </button>
          }
        />
      ) : (
        <LecturerReportContainer
          courses={courses}
          selectedCourseId={selectedCourseId}
          initialRecords={initialRecords}
          initialSummary={initialSummary}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}
