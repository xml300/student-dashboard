import { BookOpen } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Slot, useHasSlot } from "@/hooks/useSlots";
import {
  EmptyState,
  KpiSlotStrip,
  SectionHeader,
} from "@/components/CivicPrimitives";

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const hasKpis = useHasSlot("student.dashboard.kpis");
  const hasHero = useHasSlot("student.dashboard.hero");
  const hasSections = useHasSlot("student.dashboard.sections");
  const hasAnyWidget = hasKpis || hasHero || hasSections;

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow="Student Portal"
        folio={`TERM ${new Date().getFullYear()}`}
        title={`Welcome back, ${user?.name || "Student"}`}
        subtitle={
          user?.matricNo
            ? `Matriculation No. ${user.matricNo}`
            : "Your student portal is active."
        }
      />

      {!hasAnyWidget ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No feature modules enabled"
          description="Your student account is active. You can manage your profile and portal settings from the navigation menu."
        />
      ) : (
        <>
          {hasKpis && (
            <KpiSlotStrip>
              <Slot name="student.dashboard.kpis" context={{}} />
            </KpiSlotStrip>
          )}

          {hasHero && <Slot name="student.dashboard.hero" context={{}} />}

          {hasSections && (
            <div className="space-y-6">
              <Slot name="student.dashboard.sections" context={{}} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
