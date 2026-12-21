import { UserRole, type AdminProfileGetResponse } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import LecturerProfileClient from "./LecturerProfileClient";

export default function AdminProfilePage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;

  const { data, loading } = useApi<AdminProfileGetResponse | null>(
    async () => {
      try {
        return await api.get<AdminProfileGetResponse>("admin/profile");
      } catch {
        return null;
      }
    },
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  return (
    <LecturerProfileClient
      profile={{
        id: data?.id ?? user?.id ?? 0,
        name: data?.name ?? user?.name ?? "Staff",
        email: data?.email || user?.email || "",
        roleId: user?.roleId ?? UserRole.LECTURER,
        isAdmin,
        department: data?.department || "Academic Affairs",
        joinDate: data?.joinDate || String(user?.createdAt || ""),
        primaryCount: data?.courses?.length ?? 0,
        secondaryCount: data?.recentSessions?.length ?? 0,
        devicesCount: data?.devices?.length ?? 0,
        courses: (data?.courses ?? []).map((c) => ({
          code: c.code,
          name: c.name,
          status: "active",
        })),
        recentSessions: (data?.recentSessions ?? []).map((s) => ({
          id: s.id,
          courseCode: s.course || "COURSE",
          courseName: s.course || "Lecture Session",
          date: s.date,
          attendees: s.attendance,
          totalStudents: 0,
          ratePct: s.rate,
        })),
      }}
    />
  );
}
