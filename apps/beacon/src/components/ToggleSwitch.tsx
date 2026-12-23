interface ToggleSwitchProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  activeColor?: "accent" | "live";
}

export function ToggleSwitch({
  checked,
  disabled = false,
  onChange,
  ariaLabel,
  size = "md",
  activeColor = "accent",
}: ToggleSwitchProps) {
  const isSm = size === "sm";
  const trackW = isSm ? 34 : 44;
  const trackH = isSm ? 20 : 24;
  const thumb = isSm ? 14 : 18;
  const pad = 3;
  const translateX = checked ? trackW - thumb - pad * 2 : 0;

  const activeBg =
    activeColor === "live" ? "var(--live)" : "var(--accent)";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 focus:outline-none disabled:opacity-45 cursor-pointer"
      style={{
        width: trackW,
        height: trackH,
        padding: pad,
        backgroundColor: checked ? activeBg : "var(--surface-active)",
        border: checked ? "1px solid transparent" : "1px solid var(--border-strong)",
      }}
    >
      <span
        className="block rounded-full transition-transform duration-150 shadow-xs"
        style={{
          width: thumb,
          height: thumb,
          backgroundColor: checked ? "#ffffff" : "var(--ink-secondary)",
          transform: `translateX(${translateX}px)`,
        }}
      />
    </button>
  );
}
