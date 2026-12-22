import { AlertTriangle, BookOpen, Users } from "lucide-react";
import { UserRole } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useApi } from "@/hooks/useApi";
import { Slot, useHasSlot } from "@/hooks/useSlots";
import {
  EmptyState,
  KpiSlotStrip,
  KpiTile,
  SectionHeader,
} from "@/components/CivicPrimitives";

interface CoreAdminOverviewResponse {
  scope: "admin" | "staff";
  totals: {
    students?: number;
    lecturers: number;
  };
}

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const hasKpiSlots = useHasSlot("admin.overview.kpis");
  const hasPanelSlots = useHasSlot("admin.overview.panels");

  const { data: res, loading, error } = useApi<CoreAdminOverviewResponse>(
    () => api.get<CoreAdminOverviewResponse>("admin/dashboard/overview"),
    []
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !res) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Unable to load overview"
        description={error || "Dashboard data is temporarily unavailable."}
      />
    );
  }

  const showKpiStrip = isAdmin || hasKpiSlots;

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Governance" : "Faculty Portal"}
        folio={`TERM ${new Date().getFullYear()}`}
        title={isAdmin ? "Campus Overview" : "Teaching Overview"}
        subtitle={
          isAdmin
            ? "Campus-wide summary across enabled institutional modules."
            : "Overview of your faculty workspace and enabled teaching modules."
        }
      />

      {showKpiStrip && (
        <KpiSlotStrip>
          {isAdmin && res.totals.students !== undefined && (
            <KpiTile
              label="Total Students"
              value={res.totals.students}
              context={`${res.totals.lecturers} active faculty`}
              icon={<Users className="h-4 w-4" />}
            />
          )}
          <Slot name="admin.overview.kpis" context={{ isAdmin }} />
        </KpiSlotStrip>
      )}

      {hasPanelSlots ? (
        <div className="space-y-6">
          <Slot name="admin.overview.panels" context={{ isAdmin }} />
        </div>
      ) : !isAdmin && !hasKpiSlots ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No feature modules enabled"
          description="Your portal account is active. You can still manage your profile and portal settings."
        />
      ) : null}
    </div>
  );
}
