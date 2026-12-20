import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Radio,
  Archive,
  MinusCircle,
  ShieldCheck,
  ShieldAlert,
  GraduationCap,
  Briefcase,
  Building2,
  Wifi,
  WifiOff,
  CalendarClock,
  FileCheck2,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ==========================================================================
 * 1. KpiStrip
 * Unified hairline-divided strip of KPI items (flat, compact mobile 2-col).
 * ========================================================================== */

export type KpiTone =
  | "default"
  | "primary"
  | "present"
  | "late"
  | "absent"
  | "verified";

export interface KpiStripItem {
  label: string;
  value: string | number;
  delta?: string;
  context?: string;
  tone?: KpiTone;
  icon?: React.ReactNode;
  href?: string;
}

export interface KpiStripProps {
  items: KpiStripItem[];
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}

const KPI_VALUE_TONE: Record<KpiTone, string> = {
  default: "text-foreground",
  primary: "text-primary",
  present: "text-status-present",
  late: "text-status-late",
  absent: "text-status-absent",
  verified: "text-status-verified",
};

const KPI_DELTA_TONE: Record<KpiTone, string> = {
  default: "text-muted-foreground",
  primary: "text-primary",
  present: "text-status-present",
  late: "text-status-late",
  absent: "text-status-absent",
  verified: "text-status-verified",
};

const KPI_GRID_COLS: Record<NonNullable<KpiStripProps["columns"]>, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
  5: "sm:grid-cols-2 lg:grid-cols-5",
};

export function KpiStrip({ items, columns, className }: KpiStripProps) {
  const resolvedCols =
    columns ??
    (items.length <= 2
      ? 2
      : items.length === 3
        ? 3
        : items.length === 5
          ? 5
          : 4);

  const isOddCount = items.length % 2 === 1;

  return (
    <section
      aria-label="Key metrics"
      className={cn(
        "rounded-[8px] border border-border bg-surface overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "grid grid-cols-2",
          KPI_GRID_COLS[resolvedCols],
          resolvedCols === 3
            ? "[&>*:nth-child(2)]:border-l [&>*:nth-child(n+3)]:border-t sm:[&>*:nth-child(n+3)]:border-t-0 sm:[&>*:not(:first-child)]:border-l"
            : resolvedCols === 2
              ? "[&>*:nth-child(2n)]:border-l [&>*:nth-child(n+3)]:border-t"
              : "[&>*:nth-child(2n)]:border-l [&>*:nth-child(n+3)]:border-t lg:[&>*:not(:first-child)]:border-l lg:[&>*:nth-child(n+3)]:border-t-0"
        )}
      >
        {items.map((item, idx) => {
          const tone = item.tone ?? "default";
          const isLastOdd = isOddCount && idx === items.length - 1;
          const spanClass = isLastOdd
            ? resolvedCols === 3
              ? "col-span-2 sm:col-span-1"
              : "col-span-2 lg:col-span-1"
            : "";

          const inner = (
            <div className="flex h-full flex-col justify-between gap-1.5 sm:gap-2 p-3 sm:p-4 lg:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.03em] text-muted-foreground leading-tight">
                  {item.label}
                </span>
                {item.icon ? (
                  <span
                    className={cn(
                      "shrink-0 text-muted-foreground [&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-4 sm:[&>svg]:w-4",
                      tone !== "default" && KPI_VALUE_TONE[tone]
                    )}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                ) : null}
              </div>

              <div className="space-y-1">
                <div
                  className={cn(
                    "font-sans tabular-nums text-2xl sm:text-3xl lg:text-[2.25rem] font-semibold leading-none tracking-[-0.025em]",
                    KPI_VALUE_TONE[tone]
                  )}
                >
                  {item.value}
                </div>
                {item.delta ? (
                  <p
                    className={cn(
                      "font-sans tabular-nums text-[11px] sm:text-xs font-medium leading-snug",
                      KPI_DELTA_TONE[tone]
                    )}
                  >
                    {item.delta}
                  </p>
                ) : null}
              </div>

              {item.context ? (
                <p className="text-[11px] sm:text-xs leading-snug text-muted-foreground">
                  {item.context}
                </p>
              ) : null}
            </div>
          );

          if (item.href) {
            return (
              <Link
                key={`${item.label}-${idx}`}
                href={item.href}
                className={cn(
                  "block border-border hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ledger-motion",
                  spanClass
                )}
              >
                {inner}
              </Link>
            );
          }

          return (
            <div
              key={`${item.label}-${idx}`}
              className={cn("border-border", spanClass)}
            >
              {inner}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ==========================================================================
 * 2. StatusBadge
 * Always encodes status via soft bg + hairline + crisp geometric icon + text.
 * Never color alone, never pulsing dots.
 * ========================================================================== */

export type StatusKind =
  | "present"
  | "late"
  | "absent"
  | "verified"
  | "excused"
  | "active"
  | "archived"
  | "inactive"
  | "live"
  | "scheduled"
  | "completed"
  | "authorized"
  | "pending"
  | "revoked"
  | "online"
  | "offline";

export function normalizeStatus(raw: string | null | undefined): StatusKind {
  const value = (raw ?? "").trim().toLowerCase();
  switch (value) {
    case "present":
    case "checked-in":
    case "checked_in":
      return "present";
    case "late":
    case "tardy":
      return "late";
    case "absent":
    case "missed":
      return "absent";
    case "verified":
    case "ble":
    case "ble-verified":
      return "verified";
    case "excused":
      return "excused";
    case "live":
    case "open":
    case "ongoing":
      return "live";
    case "active":
    case "enabled":
      return "active";
    case "archived":
    case "closed":
      return "archived";
    case "inactive":
    case "disabled":
      return "inactive";
    case "scheduled":
    case "upcoming":
      return "scheduled";
    case "completed":
    case "ended":
    case "done":
      return "completed";
    case "authorized":
    case "approved":
    case "trusted":
      return "authorized";
    case "pending":
    case "awaiting":
      return "pending";
    case "revoked":
    case "blocked":
    case "rejected":
      return "revoked";
    case "online":
    case "connected":
      return "online";
    case "offline":
    case "disconnected":
      return "offline";
    default:
      return "inactive";
  }
}

interface StatusMeta {
  label: string;
  classes: string;
  icon: React.ComponentType<{ className?: string }>;
  dot?: boolean;
}

const STATUS_META: Record<StatusKind, StatusMeta> = {
  present: {
    label: "Present",
    classes:
      "bg-status-present-soft text-status-present border-status-present/35 dark:border-status-present/50",
    icon: CheckCircle2,
  },
  late: {
    label: "Late",
    classes:
      "bg-status-late-soft text-status-late border-status-late/35 dark:border-status-late/50",
    icon: Clock,
  },
  absent: {
    label: "Absent",
    classes:
      "bg-status-absent-soft text-status-absent border-status-absent/35 dark:border-status-absent/50",
    icon: XCircle,
  },
  verified: {
    label: "Verified",
    classes:
      "bg-status-verified-soft text-status-verified border-status-verified/35 dark:border-status-verified/50",
    icon: Radio,
  },
  excused: {
    label: "Excused",
    classes: "bg-surface-muted text-foreground border-border-strong",
    icon: FileCheck2,
  },
  active: {
    label: "Active",
    classes:
      "bg-status-present-soft text-status-present border-status-present/35 dark:border-status-present/50",
    icon: CheckCircle2,
  },
  archived: {
    label: "Archived",
    classes: "bg-surface-muted text-muted-foreground border-border-strong/70",
    icon: Archive,
  },
  inactive: {
    label: "Inactive",
    classes: "bg-surface-muted text-muted-foreground border-border-strong/70",
    icon: MinusCircle,
  },
  live: {
    label: "Live",
    classes:
      "bg-status-present-soft text-status-present border-status-present/40 dark:border-status-present/55",
    icon: Radio,
    dot: true,
  },
  scheduled: {
    label: "Scheduled",
    classes:
      "bg-status-verified-soft text-status-verified border-status-verified/35 dark:border-status-verified/50",
    icon: CalendarClock,
  },
  completed: {
    label: "Completed",
    classes: "bg-surface-muted text-muted-foreground border-border-strong/70",
    icon: CheckCircle2,
  },
  authorized: {
    label: "Authorized",
    classes:
      "bg-status-present-soft text-status-present border-status-present/35 dark:border-status-present/50",
    icon: ShieldCheck,
  },
  pending: {
    label: "Pending",
    classes:
      "bg-status-late-soft text-status-late border-status-late/35 dark:border-status-late/50",
    icon: Clock,
  },
  revoked: {
    label: "Revoked",
    classes:
      "bg-status-absent-soft text-status-absent border-status-absent/35 dark:border-status-absent/50",
    icon: ShieldAlert,
  },
  online: {
    label: "Online",
    classes:
      "bg-status-present-soft text-status-present border-status-present/35 dark:border-status-present/50",
    icon: Wifi,
  },
  offline: {
    label: "Offline",
    classes: "bg-surface-muted text-muted-foreground border-border-strong/70",
    icon: WifiOff,
  },
};

export interface StatusBadgeProps {
  status: StatusKind | (string & {});
  label?: string;
  showIcon?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function StatusBadge({
  status,
  label,
  showIcon = true,
  size = "md",
  className,
}: StatusBadgeProps) {
  const key: StatusKind =
    status in STATUS_META ? (status as StatusKind) : normalizeStatus(status);
  const meta = STATUS_META[key];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] border font-medium whitespace-nowrap leading-none",
        size === "sm" ? "px-1.5 py-1 text-[11px]" : "px-2 py-1 text-xs",
        meta.classes,
        className
      )}
    >
      {meta.dot ? (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
          aria-hidden="true"
        />
      ) : showIcon ? (
        <Icon
          className={cn("shrink-0", size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")}
          aria-hidden="true"
        />
      ) : null}
      <span>{label ?? meta.label}</span>
    </span>
  );
}

/* ==========================================================================
 * 3. RoleBadge
 * Distinct editorial portal tags matching [data-portal="student|staff|admin"].
 * ========================================================================== */

export type PortalRole = "student" | "lecturer" | "admin";

export interface RoleBadgeProps {
  role: PortalRole | number;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

const ROLE_META: Record<
  PortalRole,
  {
    label: string;
    classes: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  student: {
    label: "Student Portal",
    classes:
      "bg-status-present-soft text-status-present border-status-present/35",
    icon: GraduationCap,
  },
  lecturer: {
    label: "Staff Portal",
    classes: "bg-secondary-soft text-secondary border-secondary/35",
    icon: Briefcase,
  },
  admin: {
    label: "Campus Admin",
    classes: "bg-rail-bg text-rail-ink border-rail-border",
    icon: Building2,
  },
};

function resolveRole(role: PortalRole | number): PortalRole {
  if (role === 3 || role === "admin") return "admin";
  if (role === 2 || role === "lecturer") return "lecturer";
  return "student";
}

export function RoleBadge({
  role,
  label,
  size = "md",
  className,
}: RoleBadgeProps) {
  const key = resolveRole(role);
  const meta = ROLE_META[key];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] border font-sans font-medium uppercase tracking-[0.03em] whitespace-nowrap leading-none",
        size === "sm" ? "px-1.5 py-1 text-[10px]" : "px-2 py-1 text-[11px]",
        meta.classes,
        className
      )}
    >
      <Icon
        className={cn("shrink-0", size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")}
        aria-hidden="true"
      />
      <span>{label ?? meta.label}</span>
    </span>
  );
}

/* ==========================================================================
 * 4. AvatarMonogram
 * Crisp typographic initials avatar in the Civic Ledger palette.
 * ========================================================================== */

export type AvatarTone = "primary" | "secondary" | "verified" | "neutral";

export interface AvatarMonogramProps {
  name?: string | null;
  initials?: string;
  tone?: AvatarTone;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const AVATAR_TONE: Record<AvatarTone, string> = {
  primary: "bg-primary-soft text-primary border-primary/30",
  secondary: "bg-secondary-soft text-secondary border-secondary/35",
  verified:
    "bg-status-verified-soft text-status-verified border-status-verified/30",
  neutral: "bg-surface-muted text-foreground border-border-strong",
};

const AVATAR_SIZE: Record<NonNullable<AvatarMonogramProps["size"]>, string> = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-16 w-16 text-lg",
};

function deriveInitials(name?: string | null, explicit?: string): string {
  if (explicit && explicit.trim().length > 0) {
    return explicit.trim().slice(0, 3).toUpperCase();
  }
  const clean = (name ?? "").trim();
  if (!clean) return "AI";
  const parts = clean.split(/[\s._/-]+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function AvatarMonogram({
  name,
  initials,
  tone = "primary",
  size = "md",
  className,
}: AvatarMonogramProps) {
  const letters = deriveInitials(name, initials);

  return (
    <span
      role="img"
      aria-label={name ? `${name} avatar` : `${letters} avatar`}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-[6px] border font-mono-tabular font-medium tracking-tight",
        AVATAR_SIZE[size],
        AVATAR_TONE[tone],
        className
      )}
    >
      {letters}
    </span>
  );
}

/* ==========================================================================
 * 5. SectionHeader
 * Editorial masthead with signature double-rule on h1, folio line, and actions.
 * ========================================================================== */

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  folio?: string;
  actions?: React.ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
  bordered?: boolean;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  eyebrow,
  folio,
  actions,
  headingLevel = "h2",
  bordered = false,
  className,
}: SectionHeaderProps) {
  const Heading = headingLevel;
  const isPageMasthead = headingLevel === "h1";
  const headingSize = isPageMasthead
    ? "text-3xl sm:text-[2.25rem] lg:text-[2.625rem] leading-[1.08] tracking-[-0.025em]"
    : headingLevel === "h2"
      ? "text-xl sm:text-2xl leading-[1.18] tracking-[-0.02em]"
      : "text-lg sm:text-xl leading-[1.22] tracking-[-0.015em]";

  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        bordered &&
          (isPageMasthead
            ? "ledger-rule-double pb-3.5 sm:pb-5 mb-1"
            : "border-b border-border pb-3"),
        className
      )}
    >
      {eyebrow || folio ? (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {eyebrow ? (
            <p className="font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
              {eyebrow}
            </p>
          ) : (
            <span />
          )}
          {folio ? (
            <p className="font-mono-tabular text-[11px] text-muted-foreground whitespace-nowrap">
              {folio}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <Heading
            className={cn("font-display font-medium text-foreground", headingSize)}
          >
            {title}
          </Heading>
          {subtitle ? (
            <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ==========================================================================
 * 6. EmptyState
 * Archival ruled-paper empty state with larger Newsreader display title.
 * ========================================================================== */

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
  headingLevel?: "h2" | "h3";
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  headingLevel,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel ?? (compact ? "h3" : "h2");

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[8px] ledger-ruled border border-border text-center",
        compact ? "px-4 py-7 gap-2.5" : "px-6 py-11 sm:py-14 gap-3.5",
        className
      )}
    >
      {icon ? (
        <div
          className={cn(
            "flex items-center justify-center rounded-[6px] border border-border-strong bg-surface text-primary",
            compact
              ? "h-9 w-9 [&>svg]:h-4 [&>svg]:w-4"
              : "h-11 w-11 [&>svg]:h-5 [&>svg]:w-5"
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}

      <div className="max-w-md space-y-1.5">
        <Heading
          className={cn(
            "font-display font-medium text-foreground tracking-[-0.02em]",
            compact ? "text-lg" : "text-xl sm:text-2xl"
          )}
        >
          {title}
        </Heading>
        {description ? (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>

      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

/* ==========================================================================
 * 7. LedgerRow
 * Compact pocket-ledger row with 3px left accent stripe, inline status,
 * mono code/meta, and whole-row tap target with trailing chevron.
 * ========================================================================== */

export type LedgerAccentTone =
  | "present"
  | "late"
  | "absent"
  | "verified"
  | "neutral";

export interface LedgerRowProps {
  title: string;
  subtitle?: string;
  code?: string;
  meta?: string;
  status?: StatusKind | (string & {});
  statusLabel?: string;
  href?: string;
  accentTone?: LedgerAccentTone;
  rightSlot?: React.ReactNode;
  className?: string;
}

const LEDGER_ACCENT_BAR: Record<LedgerAccentTone, string> = {
  present: "bg-status-present",
  late: "bg-status-late",
  absent: "bg-status-absent",
  verified: "bg-status-verified",
  neutral: "bg-border-strong",
};

function inferAccentFromStatus(
  status?: StatusKind | string
): LedgerAccentTone {
  if (!status) return "neutral";
  const normalized = normalizeStatus(status);
  if (
    normalized === "present" ||
    normalized === "active" ||
    normalized === "live" ||
    normalized === "authorized" ||
    normalized === "online"
  ) {
    return "present";
  }
  if (normalized === "late" || normalized === "pending") return "late";
  if (normalized === "absent" || normalized === "revoked") return "absent";
  if (normalized === "verified" || normalized === "scheduled") return "verified";
  return "neutral";
}

export function LedgerRow({
  title,
  subtitle,
  code,
  meta,
  status,
  statusLabel,
  href,
  accentTone,
  rightSlot,
  className,
}: LedgerRowProps) {
  const tone = accentTone ?? inferAccentFromStatus(status);

  const content = (
    <div
      className={cn(
        "relative flex min-h-[56px] items-center gap-3 bg-surface pl-4 pr-3 py-2.5 sm:px-4 ledger-motion",
        href && "hover:bg-surface-muted/75",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-0 bottom-0 w-[3px]",
          LEDGER_ACCENT_BAR[tone]
        )}
      />

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {code ? (
            <span className="font-mono-tabular text-[11px] font-medium text-primary shrink-0">
              {code}
            </span>
          ) : null}
          <span className="line-clamp-2 text-sm font-medium text-foreground leading-snug">
            {title}
          </span>
        </div>

        {subtitle || meta ? (
          <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap text-xs text-muted-foreground leading-tight">
            {meta ? (
              <span className="font-mono-tabular text-[11px] text-muted-foreground min-w-0">
                {meta}
              </span>
            ) : null}
            {subtitle ? <span className="line-clamp-2 min-w-0">{subtitle}</span> : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        {status ? (
          <StatusBadge status={status} label={statusLabel} size="sm" />
        ) : null}
        {href ? (
          <ChevronRight
            className="h-4 w-4 text-muted-foreground shrink-0"
            aria-hidden="true"
          />
        ) : null}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        {content}
      </Link>
    );
  }

  return content;
}

/* ==========================================================================
 * 8. ComplianceBar
 * Compact horizontal attendance meter with vertical 75% target marker.
 * ========================================================================== */

export interface ComplianceBarProps {
  value: number;
  target?: number;
  label?: string;
  showTargetMarker?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function ComplianceBar({
  value,
  target = 75,
  label,
  showTargetMarker = true,
  size = "md",
  className,
}: ComplianceBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const clampedTarget = Math.max(0, Math.min(100, target));

  const fillClass =
    clamped >= clampedTarget
      ? "bg-status-present"
      : clamped >= 50
        ? "bg-status-late"
        : "bg-status-absent";

  return (
    <div className={cn("w-full", className)}>
      {label ? (
        <div className="mb-1 flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground truncate">{label}</span>
          <span className="font-mono-tabular font-medium text-foreground">
            {clamped}%
          </span>
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? `Attendance ${clamped} percent`}
        className={cn(
          "relative w-full overflow-visible rounded-[3px] bg-surface-muted border border-border",
          size === "sm" ? "h-1.5" : "h-2.5"
        )}
      >
        <div
          className={cn(
            "h-full rounded-[2px] ledger-motion",
            fillClass
          )}
          style={{ width: `${clamped}%` }}
        />
        {showTargetMarker ? (
          <span
            aria-hidden="true"
            title={`${clampedTarget}% mandate`}
            className="absolute top-[-2px] bottom-[-2px] w-[1.5px] bg-foreground/65"
            style={{ left: `${clampedTarget}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ==========================================================================
 * 9. SessionStrip
 * Segmented rectangular session cells showing attendance pattern at a glance.
 * ========================================================================== */

export type SessionCellStatus = "present" | "late" | "absent" | "upcoming";

export interface SessionStripCell {
  id: string | number;
  status: SessionCellStatus;
  label?: string;
}

export interface SessionStripProps {
  cells: SessionStripCell[];
  maxCells?: number;
  className?: string;
}

const SESSION_CELL_CLASS: Record<SessionCellStatus, string> = {
  present: "bg-status-present border-status-present/40",
  late: "bg-status-late border-status-late/40",
  absent: "bg-status-absent border-status-absent/40",
  upcoming: "bg-surface-muted border-border-strong",
};

const SESSION_CELL_LABEL: Record<SessionCellStatus, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  upcoming: "Upcoming",
};

export function SessionStrip({
  cells,
  maxCells = 15,
  className,
}: SessionStripProps) {
  const visible = cells.slice(-maxCells);

  return (
    <div
      role="list"
      aria-label={`Session attendance strip (${visible.length} sessions)`}
      className={cn("flex items-center gap-[3px]", className)}
    >
      {visible.map((cell) => {
        const text = cell.label
          ? `${cell.label}: ${SESSION_CELL_LABEL[cell.status]}`
          : SESSION_CELL_LABEL[cell.status];
        return (
          <span
            key={cell.id}
            role="listitem"
            title={text}
            aria-label={text}
            className={cn(
              "h-3.5 min-w-[8px] flex-1 max-w-[14px] rounded-[2px] border",
              SESSION_CELL_CLASS[cell.status]
            )}
          />
        );
      })}
    </div>
  );
}
