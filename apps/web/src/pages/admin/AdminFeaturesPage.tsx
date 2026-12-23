import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";
import type { AppModuleKey, FeatureFlagItem } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { formatLedgerDateTime } from "@/utils/format";
import { SectionHeader } from "@/components/CivicPrimitives";

interface FeaturesListResponse {
  features: FeatureFlagItem[];
  enabledModules: AppModuleKey[];
}

interface FeatureUpdateResponse extends FeaturesListResponse {
  feature: FeatureFlagItem;
}

function formatUpdatedAt(iso: string | null): string {
  if (!iso) return "Default (never modified)";
  return formatLedgerDateTime(iso);
}

export default function AdminFeaturesPage() {
  const { setEnabledModules } = useAuth();
  const [features, setFeatures] = useState<FeatureFlagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<AppModuleKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadFeatures = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<FeaturesListResponse>("admin/features");
      setFeatures(res.features);
      setEnabledModules(res.enabledModules);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load feature toggles"
      );
    } finally {
      setLoading(false);
    }
  }, [setEnabledModules]);

  useEffect(() => {
    void loadFeatures();
  }, [loadFeatures]);

  const handleToggle = async (item: FeatureFlagItem) => {
    if (!item.compiledIn || savingKey) return;

    const nextEnabled = !item.enabled;
    setSavingKey(item.key);
    setError(null);
    setStatusMessage(null);

    try {
      const res = await api.patch<FeatureUpdateResponse>(
        `admin/features/${item.key}`,
        { enabled: nextEnabled }
      );
      setFeatures(res.features);
      setEnabledModules(res.enabledModules);
      setStatusMessage(
        `${item.label} ${nextEnabled ? "enabled" : "disabled"} live.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to update ${item.label}`
      );
    } finally {
      setSavingKey(null);
    }
  };

  const enabledCount = features.filter((f) => f.enabled).length;
  const disabledCount = features.filter((f) => f.compiledIn && !f.enabled).length;
  const excludedCount = features.filter((f) => !f.compiledIn).length;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <SectionHeader
          headingLevel="h1"
          eyebrow="Platform Infrastructure"
          title="Feature Toggles"
          subtitle="Enable or disable compiled-in platform modules at runtime. Changes apply immediately to API routes and navigation."
        />
        <button
          type="button"
          onClick={() => void loadFeatures()}
          disabled={loading || savingKey !== null}
          className="min-h-[40px] px-3.5 rounded-[6px] border border-border bg-surface hover:bg-surface-muted text-xs font-medium text-foreground inline-flex items-center gap-2 self-start sm:self-auto ledger-motion cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="ledger-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
            Active
          </div>
          <div className="mt-1 font-display text-2xl font-semibold text-foreground">
            {loading ? "—" : enabledCount}
          </div>
        </div>
        <div className="ledger-surface p-4">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
            Disabled
          </div>
          <div className="mt-1 font-display text-2xl font-semibold text-foreground">
            {loading ? "—" : disabledCount}
          </div>
        </div>
        <div className="ledger-surface p-4 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground whitespace-nowrap">
            Build-Excluded
          </div>
          <div className="mt-1 font-display text-2xl font-semibold text-foreground">
            {loading ? "—" : excludedCount}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="ledger-surface border-status-absent/40 bg-status-absent/5 px-4 py-3 text-sm text-status-absent flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="ledger-surface border-status-present/40 bg-status-present/5 px-4 py-3 text-sm text-status-present flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-medium text-foreground">
              Domain Modules
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Core infrastructure (Auth, Dashboard, Profile, Settings)
              is always enabled. All changes are recorded in the audit log.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading module states…</span>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {features.map((item) => {
              const isSaving = savingKey === item.key;
              const isLocked = !item.compiledIn;

              return (
                <li
                  key={item.key}
                  className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-surface-muted/30 ledger-motion"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {item.label}
                      </span>
                      <code className="px-1.5 py-0.5 rounded-[4px] bg-surface-muted border border-border text-[11px] font-mono text-muted-foreground">
                        {item.key}
                      </code>
                      {isLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-muted text-muted-foreground border border-border">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Excluded at build
                        </span>
                      ) : item.enabled ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-status-present/10 text-status-present">
                          Enabled
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-status-absent/10 text-status-absent">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.description}
                    </p>
                    <p className="text-[11px] text-muted-foreground/80">
                      {item.updatedAt
                        ? `Last updated ${formatUpdatedAt(item.updatedAt)}${
                            item.updatedBy
                              ? ` by ${item.updatedBy.username}`
                              : ""
                          }`
                        : "Default state (enabled unless overridden)"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {isSaving && (
                      <Loader2
                        className="h-4 w-4 animate-spin text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      aria-label={`Toggle ${item.label} module`}
                      disabled={isLocked || savingKey !== null}
                      onClick={() => void handleToggle(item)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                        isLocked
                          ? "cursor-not-allowed bg-surface-muted border-border opacity-50"
                          : item.enabled
                            ? "cursor-pointer bg-primary border-primary"
                            : "cursor-pointer bg-surface-muted border-border-strong"
                      } ${savingKey !== null && !isLocked ? "opacity-70" : ""}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                          item.enabled ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
