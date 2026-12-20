import * as React from "react";
import { cn } from "@/lib/utils";

interface ActionButtonProps {
  onClick?: () => void;
  icon?: React.ReactNode;
  label: React.ReactNode;
  variant?: "default" | "primary" | "secondary" | "danger" | "ghost";
  size?: "small" | "medium" | "large";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
}

const VARIANT_CLASSES: Record<NonNullable<ActionButtonProps["variant"]>, string> = {
  primary:
    "bg-primary text-primary-foreground border border-transparent hover:bg-primary/90",
  secondary:
    "bg-secondary-soft text-secondary border border-secondary/30 hover:bg-secondary/15",
  danger:
    "bg-status-absent text-destructive-foreground border border-transparent hover:bg-status-absent/90",
  ghost:
    "bg-transparent text-foreground border border-transparent hover:bg-surface-muted",
  default:
    "bg-surface text-foreground border border-border-strong hover:bg-surface-muted hover:border-muted-foreground",
};

const SIZE_CLASSES: Record<NonNullable<ActionButtonProps["size"]>, string> = {
  small: "min-h-[36px] px-3 py-1.5 text-xs sm:min-h-[34px]",
  medium: "min-h-[44px] px-4 py-2 text-sm",
  large: "min-h-[48px] px-5 py-2.5 text-sm",
};

const ActionButton = ({
  onClick,
  icon,
  label,
  variant = "default",
  className,
  size = "medium",
  disabled = false,
  type = "button",
}: ActionButtonProps) => {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[6px] font-medium ledger-motion cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {icon ? <span className="shrink-0 [&>svg]:h-4 [&>svg]:w-4">{icon}</span> : null}
      <span>{label}</span>
    </button>
  );
};

export default ActionButton;