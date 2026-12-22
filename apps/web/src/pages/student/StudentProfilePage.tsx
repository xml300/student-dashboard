import { CalendarDays, Hash, ShieldCheck, User } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Slot, useHasSlot } from "@/hooks/useSlots";
import { formatLedgerDate } from "@/utils/format";
import {
  AvatarMonogram,
  KpiSlotStrip,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface StudentProfileResponse {
  id: number;
  username: string;
  matricNo: string | null;
  createdAt: string | null;
}

export default function StudentProfilePage() {
  const { data: profile, loading } = useApi<StudentProfileResponse>(
    () => api.get<StudentProfileResponse>("profile"),
    []
  );
  const hasStats = useHasSlot("student.profile.stats");

  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow="Student Identity"
        folio="PROFILE"
        title="My Profile"
        subtitle="Your registered student identity and account details."
      />

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <AvatarMonogram name={profile.username} size="lg" tone="primary" />
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-2xl font-medium text-foreground">
              {profile.username}
            </h2>
            <StatusBadge status="active" label="Undergraduate" size="sm" />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground font-mono-tabular">
            {profile.matricNo && (
              <span className="inline-flex items-center gap-1.5">
                <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                {profile.matricNo}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Joined {formatLedgerDate(profile.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified Account
            </span>
          </div>
        </div>
      </section>

      {hasStats && (
        <KpiSlotStrip>
          <Slot name="student.profile.stats" context={{}} />
        </KpiSlotStrip>
      )}

      <section className="ledger-surface p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
          <User className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Account Record</span>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
          <div>
            <dt className="text-xs text-muted-foreground">Username</dt>
            <dd className="font-medium text-foreground mt-0.5">
              {profile.username}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Matriculation No.</dt>
            <dd className="font-mono-tabular font-medium text-foreground mt-0.5">
              {profile.matricNo || "—"}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
