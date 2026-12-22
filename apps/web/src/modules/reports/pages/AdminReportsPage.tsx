import { useSearchParams } from "react-router-dom";
import {
  UserRole,
  type AdminReportByCourseGetResponse,
  type Course,
  type CourseItem,
} from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import LecturerReportContainer, {
  type AttendanceData,
  type Summary,
} from "@/modules/reports/components/lecturer/LecturerReportContainer";

export default function AdminReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const [searchParams] = useSearchParams();
  const requestedCourseId = searchParams.get("courseId") || undefined;

  const { data: rawCourses, loading: loadingCourses } = useApi<CourseItem[]>(
    () => api.get<CourseItem[]>("admin/courses"),
    []
  );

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

  const { data: reportData, loading: loadingReport } =
    useApi<AdminReportByCourseGetResponse>(
      () =>
        api.get<AdminReportByCourseGetResponse>(
          `admin/reports/${encodeURIComponent(selectedCourseId!)}`
        ),
      [selectedCourseId],
      Boolean(selectedCourseId)
    );

  if (loadingCourses || (selectedCourseId && loadingReport)) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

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
    <LecturerReportContainer
      courses={courses}
      selectedCourseId={selectedCourseId}
      initialRecords={initialRecords}
      initialSummary={initialSummary}
      isAdmin={isAdmin}
    />
  );
}
