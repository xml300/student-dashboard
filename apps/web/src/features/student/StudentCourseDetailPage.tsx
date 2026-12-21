import { useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { deriveSessionStatus, formatDuration, formatLedgerDate, formatLedgerTime } from "@/lib/format";
import CourseDetailClient from "./courses/CourseDetailClient";
import type { StudentCourseOverview } from "./courses/tabs/OverviewTab";
import type { StudentAttendanceRecordItem } from "./courses/tabs/AttendanceRecordsTab";
import type { CourseSessionTabItem } from "./courses/tabs/SessionsTab";
import type { EnrolledStudentItem } from "./courses/tabs/StudentsTab";

interface CourseDetailApiResponse {
  course: {
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  };
  overview: {
    attendanceRate?: number;
    lastAttendance?: string | null;
    nextSession?: string | null;
    course?: { students?: number };
  } | null;
  sessions: Array<{
    id: number;
    courseCode: string | null;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  attendance: Array<{
    recordId: number;
    sessionId: number | null;
    studentId: number | null;
    matricNo: string;
    username: string | null;
    record: number | null;
    recordedAt: string | null;
    sessionCreatedAt: string | null;
  }>;
}

export default function StudentCourseDetailPage() {
  const { courseId = "" } = useParams();
  const { data, loading, error } = useApi<CourseDetailApiResponse>(
    () =>
      api.get<CourseDetailApiResponse>(
        `courses/${encodeURIComponent(courseId)}/detail`
      ),
    [courseId],
    Boolean(courseId)
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Course not found."}
      </div>
    );
  }

  const nowMs = Date.now();
  const liveSession = data.sessions.find(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );

  const courseOverview: StudentCourseOverview = {
    courseCode: data.course.code,
    courseName: data.course.name,
    courseDesc: data.course.desc,
    courseUnit: data.course.unit,
    semesterLabel: `Semester ${data.course.semester}`,
    status: data.course.status,
    students: data.overview?.course?.students ?? 0,
    attended: data.attendance.filter((a) => a.record === 1).length,
    totalRecords: data.attendance.length,
    attendancePercent: Math.round(Number(data.overview?.attendanceRate ?? 0)),
    lastSessionLabel: data.overview?.lastAttendance || "—",
    nextSessionLabel: data.overview?.nextSession || "—",
  };

  const attendanceRecords: StudentAttendanceRecordItem[] = data.attendance.map(
    (a) => ({
      id: a.recordId,
      sessionId: a.sessionId ?? null,
      dateLabel: formatLedgerDate(a.sessionCreatedAt || a.recordedAt),
      timeLabel: formatLedgerTime(a.recordedAt || a.sessionCreatedAt),
      durationLabel: "—",
      status: a.record === 1 ? "present" : "absent",
    })
  );

  const sessions: CourseSessionTabItem[] = data.sessions.map((s) => ({
    id: s.id,
    dateLabel: formatLedgerDate(s.startedAt),
    timeLabel: formatLedgerTime(s.startedAt),
    durationLabel: formatDuration(s.duration),
    status: deriveSessionStatus(
      s.startedAt,
      s.endedAt,
      s.duration,
      s.status,
      nowMs
    ),
    myRecord: null,
  }));

  const studentMap = new Map<string, EnrolledStudentItem>();
  for (const a of data.attendance) {
    if (!studentMap.has(a.matricNo)) {
      studentMap.set(a.matricNo, {
        id: a.studentId ?? 0,
        name: a.username || a.matricNo,
        matricNo: a.matricNo,
      });
    }
  }

  return (
    <CourseDetailClient
      course={courseOverview}
      attendanceRecords={attendanceRecords}
      sessions={sessions}
      students={Array.from(studentMap.values())}
      liveSessionId={liveSession?.id ?? null}
    />
  );
}
