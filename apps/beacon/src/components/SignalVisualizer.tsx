import { Radio, AlertTriangle, Loader2 } from "lucide-react";
import type { BeaconLifecycleState } from "../lib/tauri";

interface SignalVisualizerProps {
  state: BeaconLifecycleState;
}

export function SignalVisualizer({ state }: SignalVisualizerProps) {
  const isAdvertising = state === "advertising";
  const isStarting = state === "starting";
  const isError = state === "error";

  const accentColor = isAdvertising
    ? "var(--status-active)"
    : isError
      ? "var(--status-danger)"
      : isStarting
        ? "var(--brass)"
        : "var(--ink-muted)";

  const softBg = isAdvertising
    ? "var(--status-active-soft)"
    : isError
      ? "var(--status-danger-soft)"
      : isStarting
        ? "var(--brass-soft)"
        : "var(--surface-muted)";

  return (
    <div className="relative flex items-center justify-center h-32 w-32 mx-auto">
      {/* Static architectural guide ring */}
      <div
        className="absolute inset-1 rounded-full border border-dashed transition-colors duration-300"
        style={{
          borderColor: isAdvertising
            ? "color-mix(in oklch, var(--status-active) 35%, transparent)"
            : "var(--border)",
        }}
      />

      {/* Animated transmit rings when advertising */}
      {isAdvertising && (
        <>
          <span
            className="beacon-ring-1 absolute h-20 w-20 rounded-full border-2 pointer-events-none"
            style={{ borderColor: "var(--status-active)" }}
          />
          <span
            className="beacon-ring-2 absolute h-20 w-20 rounded-full border pointer-events-none"
            style={{ borderColor: "var(--status-active)" }}
          />
        </>
      )}

      {/* Center medallion */}
      <div
        className="relative z-10 h-16 w-16 rounded-full flex items-center justify-center border transition-all duration-300"
        style={{
          backgroundColor: softBg,
          borderColor: isAdvertising
            ? "var(--status-active)"
            : isError
              ? "var(--status-danger)"
              : "var(--border-strong)",
          color: accentColor,
          boxShadow: isAdvertising
            ? "0 8px 24px -8px color-mix(in oklch, var(--status-active) 45%, transparent)"
            : "none",
        }}
      >
        {isStarting ? (
          <Loader2 className="h-7 w-7 animate-spin" />
        ) : isError ? (
          <AlertTriangle className="h-7 w-7" />
        ) : (
          <Radio className="h-7 w-7" />
        )}
      </div>
    </div>
  );
}
