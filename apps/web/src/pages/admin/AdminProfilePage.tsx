import { useState } from "react";
import { CalendarDays, CheckCircle2, Save, ShieldCheck } from "lucide-react";
import { UserRole } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useApi } from "@/hooks/useApi";
import { Slot, useHasSlot } from "@/hooks/useSlots";
import { formatLedgerDate } from "@/utils/format";
import {
  AvatarMonogram,
  KpiSlotStrip,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface CoreAdminProfileResponse {
  id: number;
  name: string;
  department: string;
  email: string;
  phone: string;
  joinDate: string | null;
}

export default function AdminProfilePage() {
  const { user, refreshUser } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const hasStats = useHasSlot("admin.profile.stats");

  const { data: profile, loading, refetch } = useApi<CoreAdminProfileResponse>(
    () => api.get<CoreAdminProfileResponse>("admin/profile"),
    []
  );

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  const displayName = nameDraft ?? profile.name;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await api.patch("admin/profile", { name: displayName.trim() });
      await Promise.all([refetch(), refreshUser()]);
      setNameDraft(null);
      setFeedback("Profile updated.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Governance" : "Faculty Identity"}
        folio="PROFILE"
        title="Profile"
        subtitle="Manage your institutional identity and account details."
      />

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <AvatarMonogram
          name={profile.name}
          size="lg"
          tone={isAdmin ? "neutral" : "secondary"}
        />
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-2xl font-medium text-foreground">
              {profile.name}
            </h2>
            <StatusBadge
              status="active"
              label={isAdmin ? "Campus Admin" : "Faculty"}
              size="sm"
            />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground font-mono-tabular">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Joined {formatLedgerDate(profile.joinDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified Staff Account
            </span>
          </div>
        </div>
      </section>

      {hasStats && (
        <KpiSlotStrip>
          <Slot name="admin.profile.stats" context={{ isAdmin }} />
        </KpiSlotStrip>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="ledger-surface p-5 sm:p-6 space-y-4"
      >
        <h3 className="font-display text-lg font-medium text-foreground">
          Update Display Name
        </h3>
        <div>
          <label
            htmlFor="admin-profile-name"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-2"
          >
            Display Name
          </label>
          <input
            id="admin-profile-name"
            type="text"
            value={displayName}
            onChange={(e) => setNameDraft(e.target.value)}
            className="admin-input max-w-md"
          />
        </div>
        <div className="flex items-center justify-between gap-3 pt-2">
          <div>
            {feedback && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-status-present"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {feedback}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary min-h-[44px]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving…" : "Save Profile"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
