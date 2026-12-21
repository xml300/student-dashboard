import { useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import CourseDetailClient from "./courses/CourseDetailClient";

interface AdminCourseDetailApi {
  course: {
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
    createdAt: string;
    updatedAt: string;
  };
  overview: {
    attendanceRate?: number;
    lastAttendance?: string | null;
    nextSession?: string | null;
    recentSessions?: Array<{
      date: string;
      attendees: number;
      totalStudents: number;
      rate: string;
    }>;
  } | null;
  sessions: Array<{
    id: number;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  attendance: Array<{
    studentId: number | null;
    matricNo: string;
    username: string | null;
  }>;
  enrolledCount: number;
}

export default function AdminCourseDetailPage() {
  const { courseId = "" } = useParams();
  const { data, loading, error } = useApi<AdminCourseDetailApi>(
    () =>
      api.get<AdminCourseDetailApi>(
        `admin/courses/${encodeURIComponent(courseId)}/detail`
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

  const studentMap = new Map<
    string,
    { studentId: number; username: string; matricNo: string }
  >();
  for (const a of data.attendance) {
    if (!studentMap.has(a.matricNo)) {
      studentMap.set(a.matricNo, {
        studentId: a.studentId ?? 0,
        username: a.username || a.matricNo,
        matricNo: a.matricNo,
      });
    }
  }

  const payload = {
    id: 0,
    courseCode: data.course.code,
    courseName: data.course.name,
    courseDesc: data.course.desc,
    courseUnit: data.course.unit,
    semester: data.course.semester,
    status: data.course.status,
    createdAt: new Date(data.course.createdAt),
    updatedAt: new Date(data.course.updatedAt),
    students: Array.from(studentMap.values()),
    attendanceRate: Number(data.overview?.attendanceRate ?? 0) / 100,
    recentSessions: data.sessions.map((s) => ({
      id: s.id,
      date: new Date(s.startedAt).toLocaleDateString(),
      attendees: 0,
      totalStudents: data.enrolledCount,
      rate: 0,
      sessionDatetime: new Date(s.startedAt),
    })),
    lastAttendance: data.overview?.lastAttendance || "N/A",
    nextSession: data.overview?.nextSession || "N/A",
    lecturerName: "Faculty",
    studentStats: [],
    isAdmin: false,
  };

  return <CourseDetailClient course={payload} />;
}
