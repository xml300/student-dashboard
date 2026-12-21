import { BookOpen, ShieldCheck, Smartphone, User } from "lucide-react";
import Link from "@/components/Link";
import { api } from "@/lib/api";
import { MODULES } from "@/lib/features";
import { useApi } from "@/lib/useApi";
import {
  AvatarMonogram,
  KpiStrip,
  SectionHeader,
  StatusBadge,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import { formatLedgerDate } from "@/lib/format";

interface StudentProfileResponse {
  id: number;
  username: string;
  matricNo: string | null;
  createdAt: string;
  enrolledCourses: Array<{ code: string; name: string; unit: number }>;
  device: { uuid: string; type: string | null; status: string } | null;
  attendanceRows: Array<{ record: number }>;
}

export default function StudentProfilePage() {
  const { data, loading, error } = useApi<StudentProfileResponse>(
    () => api.get<StudentProfileResponse>("profile"),
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Unable to load profile."}
      </div>
    );
  }

  const total = data.attendanceRows.length;
  const present = data.attendanceRows.filter((r) => r.record === 1).length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  const kpiItems: KpiStripItem[] = [];
  if (MODULES.courses) {
    kpiItems.push({
      label: "Enrolled Courses",
      value: data.enrolledCourses.length,
      icon: <BookOpen className="h-4 w-4" />,
    });
  }
  if (MODULES.attendance) {
    kpiItems.push({
      label: "Attendance Rate",
      value: `${rate}%`,
      delta: `${present}/${total} sessions`,
      tone: rate >= 75 ? "present" : "late",
      icon: <ShieldCheck className="h-4 w-4" />,
    });
  }
  if (MODULES.devices) {
    kpiItems.push({
      label: "Authorized Device",
      value: data.device ? data.device.type || "Linked" : "None",
      delta: data.device ? data.device.status : "Not linked",
      icon: <Smartphone className="h-4 w-4" />,
    });
  }
  kpiItems.push({
    label: "Portal Role",
    value: "Student",
    icon: <User className="h-4 w-4" />,
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Student Profile"
        title={data.username}
        subtitle={`Matriculation: ${data.matricNo || "—"} · Member since ${formatLedgerDate(data.createdAt)}`}
        headingLevel="h1"
        bordered
      />

      <div className="ledger-surface p-5 flex items-center gap-4">
        <AvatarMonogram name={data.username} size="lg" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">
            {data.username}
          </h2>
          <p className="font-mono-tabular text-xs text-muted-foreground">
            {data.matricNo || "No matriculation number"}
          </p>
        </div>
      </div>

      <KpiStrip items={kpiItems} />

      {MODULES.devices && (
        <div className="ledger-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Authorized Device
            </h3>
            <Link href="/device" className="text-xs text-primary hover:underline">
              Manage device
            </Link>
          </div>
          {data.device ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular text-muted-foreground break-all">
                {data.device.uuid}
              </span>
              <StatusBadge status={data.device.status} size="sm" />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No device authorized yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
