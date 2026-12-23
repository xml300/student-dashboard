import { useParams, useSearchParams } from "react-router-dom";
import type { AdminDeviceListItem } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import AttendanceClient, {
  type AttendanceEnrolledStudent,
  type AttendanceSessionPayload,
} from "@/modules/attendance/components/AttendanceClient";

interface CourseDetailForAttendance {
  course: {
    code: string;
    name: string;
    unit: number;
    semester: number;
    status: string;
  };
  sessions: Array<{
    id: number;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
    checkInMethod?: "ble" | "qr" | "manual";
    lateAfterMinutes?: number | null;
    title?: string | null;
    location?: string | null;
    sessionType?: "lecture" | "lab" | "tutorial" | "exam";
  }>;
  attendance: Array<{
    recordId: number;
    sessionId: number | null;
    studentId: number | null;
    matricNo: string;
    username: string | null;
    record: number | null;
    recordedAt: string | null;
    checkInMethod?: string | null;
    remarks?: string | null;
  }>;
}

export default function AdminCourseAttendancePage() {
  const { courseId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const initialSessionParam = searchParams.get("sessionId");

  const { data, loading, error } = useApi<{
    detail: CourseDetailForAttendance;
    devices: AdminDeviceListItem[];
  }>(
    async () => {
      const [detail, devices] = await Promise.all([
        api.get<CourseDetailForAttendance>(
          `admin/courses/${encodeURIComponent(courseId)}/detail`
        ),
        api.get<AdminDeviceListItem[]>("admin/devices").catch(() => []),
      ]);
      return { detail, devices };
    },
    [courseId],
    Boolean(courseId)
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="ledger-surface p-5 space-y-3">
          <div className="h-4 w-32 rounded-[4px] bg-surface-muted animate-pulse" />
          <div className="h-7 w-64 rounded-[4px] bg-surface-muted animate-pulse" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
        <div className="ledger-surface p-5 space-y-3">
          <div className="h-10 w-full rounded-[6px] bg-surface-muted animate-pulse" />
          <div className="h-12 w-full rounded-[6px] bg-surface-muted animate-pulse" />
          <div className="h-12 w-full rounded-[6px] bg-surface-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Unable to load course attendance."}
      </div>
    );
  }

  const studentMap = new Map<number, AttendanceEnrolledStudent>();
  for (const a of data.detail.attendance) {
    if (a.studentId && !studentMap.has(a.studentId)) {
      studentMap.set(a.studentId, {
        studentId: a.studentId,
        username: a.username || a.matricNo,
        matricNo: a.matricNo,
      });
    }
  }

  const sessions: AttendanceSessionPayload[] = data.detail.sessions.map((s) => {
    const records = data.detail.attendance
      .filter((a) => a.sessionId === s.id && a.studentId !== null)
      .map((a) => ({
        recordId: a.recordId,
        studentId: a.studentId!,
        username: a.username || a.matricNo,
        matricNo: a.matricNo,
        attendanceRecord: a.record ?? 0,
        recordedAt: a.recordedAt,
        checkInMethod: a.checkInMethod ?? null,
        remarks: a.remarks ?? null,
      }));

    return {
      id: s.id,
      courseCode: data.detail.course.code,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      duration: s.duration,
      status: s.status,
      checkInMethod: s.checkInMethod ?? "ble",
      lateAfterMinutes: s.lateAfterMinutes ?? null,
      title: s.title ?? null,
      location: s.location ?? null,
      sessionType: s.sessionType ?? "lecture",
      records,
    };
  });

  const hasActiveDevice = data.devices.some(
    (d) => (d.status || "").toLowerCase() === "active"
  );

  return (
    <AttendanceClient
      course={{
        code: data.detail.course.code,
        name: data.detail.course.name,
        description: "",
        unit: data.detail.course.unit,
        semester: data.detail.course.semester,
        enrolledCount: studentMap.size,
      }}
      enrolledStudents={Array.from(studentMap.values())}
      initialSessions={sessions}
      initialSelectedSessionId={
        initialSessionParam ? Number(initialSessionParam) : null
      }
      hasActiveDevice={hasActiveDevice}
    />
  );
}
