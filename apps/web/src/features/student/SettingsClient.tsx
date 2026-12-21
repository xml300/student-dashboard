import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { MODULES } from "@/lib/features";
import {
  Bell,
  Check,
  LogOut,
  Monitor,
  Moon,
  Radio,
  Sun,
} from "lucide-react";
import { SectionHeader } from "@/components/CivicPrimitives";

interface SettingsClientProps {
  username: string;
  matricNo: string;
}

const PREFS_KEY = "attendiq_student_prefs_v1";

interface Prefs {
  sessionReminders: boolean;
  lowAttendanceAlerts: boolean;
  bleCheckInTips: boolean;
}

const DEFAULT_PREFS: Prefs = {
  sessionReminders: true,
  lowAttendanceAlerts: true,
  bleCheckInTips: true,
};

export default function SettingsClient({
  username,
  matricNo,
}: SettingsClientProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Prefs>;
        setPrefs({
          sessionReminders: parsed.sessionReminders ?? true,
          lowAttendanceAlerts: parsed.lowAttendanceAlerts ?? true,
          bleCheckInTips: parsed.bleCheckInTips ?? true,
        });
      }
    } catch {
      // ignore invalid localStorage data
    }
  }, []);

  const handleSave = () => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const themeOptions = [
    {
      id: "light",
      label: "Light",
      desc: "Archival paper & deep ink",
      icon: Sun,
    },
    {
      id: "dark",
      label: "Dark",
      desc: "Deep slate ink & warm bone",
      icon: Moon,
    },
    {
      id: "system",
      label: "System",
      desc: "Match device preference",
      icon: Monitor,
    },
  ] as const;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <SectionHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Configure display appearance, check-in reminders, and session preferences for your student portal."
        headingLevel="h1"
        bordered
      />

      {savedBanner && (
        <div
          role="status"
          className="rounded-[6px] border border-status-present/30 bg-status-present-soft px-4 py-3 text-sm font-medium text-status-present flex items-center gap-2"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Preferences saved locally on this device.</span>
        </div>
      )}

      {/* Appearance / Theme */}
      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-surface-muted">
          <h2 className="font-display text-lg font-medium text-foreground">
            Appearance
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Select your preferred Civic Ledger surface polarity
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = mounted && theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(opt.id)}
                className={`flex min-h-[72px] flex-col items-start justify-between gap-2 p-3.5 rounded-[6px] border text-left ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? "bg-primary-soft border-primary/40 text-foreground"
                    : "bg-surface border-border hover:bg-surface-muted hover:border-border-strong text-foreground"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-primary" : "text-muted-foreground"}`}
                    aria-hidden="true"
                  />
                  {active && (
                    <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em] text-primary">
                      Active
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium leading-none">{opt.label}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {opt.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Check-in & Notification Preferences */}
      {(() => {
        const prefItems = [
          ...(MODULES.schedule || MODULES.attendance
            ? [
                {
                  key: "sessionReminders" as const,
                  icon: Bell,
                  title: "Session reminders",
                  desc: "Highlight upcoming lecture windows on your dashboard and timetable.",
                },
              ]
            : []),
          ...(MODULES.attendance
            ? [
                {
                  key: "lowAttendanceAlerts" as const,
                  icon: Bell,
                  title: "Threshold warnings",
                  desc: "Flag courses dropping below the 75% attendance requirement.",
                },
              ]
            : []),
          ...(MODULES.attendance && MODULES.devices
            ? [
                {
                  key: "bleCheckInTips" as const,
                  icon: Radio,
                  title: "BLE verification guidance",
                  desc: "Display Bluetooth proximity instructions before scanning for beacons.",
                },
              ]
            : []),
        ];

        if (prefItems.length === 0) return null;

        return (
          <section className="ledger-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-surface-muted">
              <h2 className="font-display text-lg font-medium text-foreground">
                Notifications &amp; Check-In
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Local display preferences for reminders and Bluetooth guidance
              </p>
            </div>

            <div className="divide-y divide-border">
              {prefItems.map((item) => {
                const Icon = item.icon;
                const checked = prefs[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex min-h-[64px] items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-muted/40 ledger-motion cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Icon
                        className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-foreground block">
                          {item.title}
                        </span>
                        <span className="text-xs text-muted-foreground block mt-0.5">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setPrefs((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="h-5 w-5 rounded-[4px] border-border-strong accent-primary shrink-0 cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>

            <div className="px-5 py-4 border-t border-border bg-surface-muted/40 flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 w-full sm:w-auto"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Save Preferences</span>
              </button>
            </div>
          </section>
        );
      })()}

      {/* Account Summary & Session */}
      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-medium text-foreground">
            Account Session
          </h2>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {username}
            </p>
            <p className="font-mono-tabular text-xs text-muted-foreground break-all">
              {matricNo}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate("/login", { replace: true }));
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2 rounded-[6px] border border-status-absent/30 bg-status-absent-soft text-sm font-medium text-status-absent hover:bg-status-absent/15 ledger-motion cursor-pointer shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </section>
    </div>
  );
}
