"use client";

import { useState } from "react";
import Image from "next/image";
import { CheckCircleIcon, CloudArrowUpIcon } from "@heroicons/react/24/outline";

const COLOR_PRESETS = ["#2563EB", "#0D9488", "#4F46E5", "#D97706", "#DC2626", "#059669"];

export default function SettingsPage() {
  const [siteName, setSiteName] = useState("AttendIQ");
  const [primaryColor, setPrimaryColor] = useState("#2563EB");
  const [logo, setLogo] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure institutional branding and admin portal appearance.
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="admin-card overflow-hidden">
        <div className="p-6 space-y-6">
          {/* Site Name */}
          <div>
            <label htmlFor="siteName" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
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

          {/* Primary Color */}
          <div className="pt-5 border-t border-border-color">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Brand Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.currentTarget.value)}
                className="h-10 w-10 rounded-lg cursor-pointer border border-border-color bg-transparent p-0.5"
                aria-label="Choose custom primary color"
              />
              <div className="flex items-center gap-2">
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPrimaryColor(hex)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                      primaryColor.toLowerCase() === hex.toLowerCase()
                        ? "scale-110 border-foreground"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-surface-subtle text-foreground border border-border-color">
                {primaryColor.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Logo Upload */}
          <div className="pt-5 border-t border-border-color">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Institutional Logo
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-border-color bg-surface-subtle/50 hover:border-primary-accent hover:text-primary-accent text-xs font-medium text-foreground cursor-pointer transition-colors">
                <CloudArrowUpIcon className="h-4 w-4" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="hidden"
                />
              </label>

              {logo && (
                <div className="flex items-center gap-3 p-2 rounded-lg border border-border-color bg-surface-subtle">
                  <Image
                    src={logo}
                    alt="Logo preview"
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setLogo(null)}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline pr-1 cursor-pointer"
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

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border-color bg-surface-subtle/40 flex items-center justify-between gap-4">
          <div>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircleIcon className="h-4 w-4" />
                Settings saved successfully
              </span>
            )}
          </div>
          <button type="submit" className="btn-primary">
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
