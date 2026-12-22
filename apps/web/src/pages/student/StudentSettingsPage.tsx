import { useEffect, useState } from "react";
import { Check, Moon, Sun, Monitor, Bell } from "lucide-react";
import { useTheme, type Theme } from "@/hooks/useTheme";
import { useSlotRegistry } from "@/hooks/useSlots";
import { SectionHeader } from "@/components/CivicPrimitives";

const STORAGE_KEY = "attendiq.student.preferences";

export default function StudentSettingsPage() {
  const { theme, setTheme } = useTheme();
  const { studentNotificationPreferences } = useSlotRegistry();
  const [mounted, setMounted] = useState(false);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPrefs(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  const isChecked = (key: string, defaultValue = true) =>
    key in prefs ? Boolean(prefs[key]) : defaultValue;

  const togglePref = (key: string, defaultValue = true) => {
    const next = { ...prefs, [key]: !isChecked(key, defaultValue) };
    setPrefs(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow="Account"
        folio="PREFERENCES"
        title="Settings"
        subtitle="Manage your reading theme and portal notification preferences."
      />

      <section className="ledger-surface p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            Display Theme
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose between light paper, dark slate, or your system default.
          </p>
        </div>

        <div
          className="grid grid-cols-3 gap-2.5"
          role="group"
          aria-label="Display theme"
        >
          {[
            { id: "light", label: "Light", icon: Sun },
            { id: "dark", label: "Dark", icon: Moon },
            { id: "system", label: "System", icon: Monitor },
          ].map(({ id, label, icon: Icon }) => {
            const active = mounted && theme === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(id as Theme)}
                className={`min-h-[48px] px-3 rounded-[6px] border text-sm font-medium inline-flex items-center justify-center gap-2 ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? "bg-primary-soft text-primary border-primary/40"
                    : "bg-surface text-foreground border-border hover:bg-surface-muted"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {studentNotificationPreferences.length > 0 && (
        <section className="ledger-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium text-foreground">
                Notifications
              </h2>
            </div>
            {saved && (
              <span
                role="status"
                className="inline-flex items-center gap-1 text-xs font-medium text-status-present"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Saved
              </span>
            )}
          </div>

          <ul className="divide-y divide-border">
            {studentNotificationPreferences.map((item) => {
              const checked = isChecked(item.key, item.defaultValue ?? true);
              return (
                <li
                  key={item.key}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() =>
                      togglePref(item.key, item.defaultValue ?? true)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      checked
                        ? "bg-primary border-primary"
                        : "bg-surface-muted border-border-strong"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        checked ? "translate-x-5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
