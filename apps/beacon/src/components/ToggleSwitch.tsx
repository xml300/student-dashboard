interface ToggleSwitchProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  ariaDescribedBy?: string;
  size?: "sm" | "md";
  activeColor?: "accent" | "live";
}

export function ToggleSwitch({
  checked,
  disabled = false,
  onChange,
  ariaLabel,
  ariaDescribedBy,
  size = "md",
  activeColor = "accent",
}: ToggleSwitchProps) {
  const isSm = size === "sm";
  const trackW = isSm ? 40 : 44;
  const trackH = isSm ? 22 : 24;
  const thumb = isSm ? 18 : 20;
  const pad = 2;
  const translateX = checked ? trackW - thumb - pad * 2 : 0;

  const activeBg =
    activeColor === "live"
      ? "var(--switch-live-bg)"
      : "var(--switch-primary-bg)";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex shrink-0 items-center rounded-full transition-colors duration-120 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-45 cursor-pointer"
      style={{
        width: trackW,
        height: trackH,
        padding: pad,
        backgroundColor: checked ? activeBg : "var(--surface-container-highest)",
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none block rounded-full transition-transform duration-120 ease-out"
        style={{
          width: thumb,
          height: thumb,
          backgroundColor: checked
            ? "var(--switch-thumb-on)"
            : "var(--on-surface-variant)",
          transform: `translateX(${translateX}px)`,
        }}
      />
    </button>
  );
}
