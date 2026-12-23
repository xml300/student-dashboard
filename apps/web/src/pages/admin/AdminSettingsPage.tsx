import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Save,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import { UserRole } from "@attendiq/shared";
import { useAuth } from "@/hooks/useAuth";
import { useTheme, type Theme } from "@/hooks/useTheme";
import { Slot } from "@/hooks/useSlots";
import { SectionHeader } from "@/components/CivicPrimitives";

const ACCENT_PRESETS = [
  { name: "Spruce", token: "oklch(0.365 0.068 165)" },
  { name: "Ochre", token: "oklch(0.565 0.115 62)" },
  { name: "Steel", token: "oklch(0.455 0.095 235)" },
  { name: "Slate", token: "oklch(0.285 0.015 245)" },
];

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [siteName, setSiteName] = useState("AttendIQ");
  const [selectedPreset, setSelectedPreset] = useState("Spruce");
  const [logo, setLogo] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          setLogo(ev.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setLogo(null);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <SectionHeader
        headingLevel="h1"
        eyebrow="Portal Preferences"
        title="Settings"
        subtitle="Manage your reading theme preference and preview institutional portal branding options."
      />

      <section className="ledger-surface p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            Display Theme
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Switch between crisp archival paper (light) and deep slate-ink (dark).
          </p>
        </div>

        <div
          className="grid grid-cols-3 gap-2.5"
          role="group"
          aria-label="Display theme options"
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

      <Slot name="admin.settings.sections" context={{ isAdmin }} />

      <form
        onSubmit={handleSaveSettings}
        className="ledger-surface overflow-hidden"
      >
        <div className="p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-medium text-foreground">
              Institutional Branding (Preview)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Campus-wide identity preferences previewed locally in this workspace.
            </p>
          </div>

          <div>
            <label
              htmlFor="siteName"
              className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-2"
            >
              Portal Name
            </label>
            <input
              id="siteName"
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="Enter institutional portal name"
              className="admin-input max-w-md"
            />
          </div>

          <div className="pt-5 border-t border-border">
            <span
              id="palette-ref-label"
              className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-2.5"
            >
              Institutional Palette Reference
            </span>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              role="group"
              aria-labelledby="palette-ref-label"
            >
              {ACCENT_PRESETS.map((preset) => {
                const active = selectedPreset === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPreset(preset.name)}
                    className={`min-h-[44px] px-3 rounded-[6px] border text-xs font-medium inline-flex items-center justify-center sm:justify-start gap-2 ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-[3px] border border-border shrink-0"
                      style={{ backgroundColor: preset.token }}
                      aria-hidden="true"
                    />
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-border">
            <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-2">
              Institutional Logo
            </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <label className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 rounded-[6px] border border-dashed border-border-strong bg-surface-muted/40 hover:border-primary hover:text-primary text-xs font-medium text-foreground cursor-pointer ledger-motion focus-within:ring-2 focus-within:ring-primary">
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
              </label>

              {logo && (
                <div className="flex items-center gap-3 p-2 rounded-[6px] border border-border bg-surface-muted">
                  <img
                    src={logo}
                    alt="Logo preview"
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain rounded-[4px]"
                  />
                  <button
                    type="button"
                    onClick={() => setLogo(null)}
                    className="text-xs font-medium text-status-absent hover:underline px-2 min-h-[44px] inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              PNG, SVG, or JPG recommended (at least 100×100px).
            </p>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-border bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            {saved && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-status-present"
              >
                <CheckCircle2 className="h-4 w-4" />
                Local preview saved
              </span>
            )}
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full sm:w-auto">
            <Save className="h-4 w-4" />
            Save Local Preview
          </button>
        </div>
      </form>
    </div>
  );
}
