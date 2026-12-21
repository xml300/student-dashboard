import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  BarChart3,
  Smartphone,
  CalendarDays,
  Clock,
  ShieldCheck,
  CircleUser,
  Settings,
  LogOut,
  X,
  Landmark,
} from "lucide-react";
import { UserRole, type AppModuleKey } from "@attendiq/shared";
import Link from "@/components/Link";
import { useAuth } from "@/lib/auth";
import { isModuleEnabled } from "@/lib/features";
import { AvatarMonogram } from "@/components/CivicPrimitives";
import ThemeToggleButton from "@/components/ThemeToggleButton";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  exact?: boolean;
  keywords?: string;
  module?: AppModuleKey;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

function moduleForAdminHref(href: string): AppModuleKey | undefined {
  if (href.startsWith("/admin/courses")) return "courses";
  if (href.startsWith("/admin/attendance-reports")) return "reports";
  if (href.startsWith("/admin/schedule")) return "schedule";
  if (href.startsWith("/admin/devices")) return "devices";
  if (href.startsWith("/admin/activities")) return "activities";
  if (href.startsWith("/admin/audit-logs")) return "auditLogs";
  return undefined;
}

function filterGroupsByModules(groups: NavGroup[]): NavGroup[] {
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        const mod = item.module ?? moduleForAdminHref(item.href);
        return !mod || isModuleEnabled(mod);
      }),
    }))
    .filter((g) => g.items.length > 0);
}

export function getAdminNavGroups(isAdmin: boolean): NavGroup[] {
  return filterGroupsByModules(getRawAdminNavGroups(isAdmin));
}

function getRawAdminNavGroups(isAdmin: boolean): NavGroup[] {
  if (isAdmin) {
    return [
      {
        title: "Governance",
        items: [
          {
            label: "Campus Overview",
            href: "/admin",
            icon: LayoutDashboard,
            exact: true,
            keywords: "home dashboard metrics kpi summary triage",
          },
          {
            label: "Faculty Directory",
            href: "/admin#faculty-directory",
            icon: Users,
            keywords: "lecturers staff teachers load directory",
          },
        ],
      },
      {
        title: "Academic Registry",
        items: [
          {
            label: "All Courses",
            href: "/admin/courses",
            icon: BookOpen,
            keywords: "modules catalog registry curriculum enrollment",
          },
          {
            label: "Attendance Reports",
            href: "/admin/attendance-reports",
            icon: BarChart3,
            keywords: "analytics export csv pdf compliance mandate",
          },
          {
            label: "Master Schedule",
            href: "/admin/schedule",
            icon: CalendarDays,
            keywords: "timetable calendar sessions classes",
          },
        ],
      },
      {
        title: "Infrastructure",
        items: [
          {
            label: "Campus Devices",
            href: "/admin/devices",
            icon: Smartphone,
            keywords: "hardware beacons phones laptops authorized",
          },
          {
            label: "System Activity",
            href: "/admin/activities",
            icon: Clock,
            keywords: "activity feed events history",
          },
          {
            label: "Audit Logs",
            href: "/admin/audit-logs",
            icon: ShieldCheck,
            keywords: "audit trail security mutations immutable logs",
          },
        ],
      },
      {
        title: "Account",
        items: [
          {
            label: "Profile",
            href: "/admin/profile",
            icon: CircleUser,
            keywords: "account identity admin",
          },
          {
            label: "Settings",
            href: "/admin/settings",
            icon: Settings,
            keywords: "theme appearance branding preferences",
          },
        ],
      },
    ];
  }

  return [
    {
      title: "Teaching",
      items: [
        {
          label: "Teaching Overview",
          href: "/admin",
          icon: LayoutDashboard,
          exact: true,
          keywords: "home dashboard summary load setup",
        },
      ],
    },
    {
      title: "My Load",
      items: [
        {
          label: "My Courses",
          href: "/admin/courses",
          icon: BookOpen,
          keywords: "modules assigned roster attendance claim",
        },
        {
          label: "Course Reports",
          href: "/admin/attendance-reports",
          icon: BarChart3,
          keywords: "analytics export students insights",
        },
        {
          label: "My Schedule",
          href: "/admin/schedule",
          icon: CalendarDays,
          keywords: "timetable calendar sessions lectures",
        },
      ],
    },
    {
      title: "Classroom",
      items: [
        {
          label: "My Devices",
          href: "/admin/devices",
          icon: Smartphone,
          keywords: "hardware phone laptop authorized",
        },
        {
          label: "Activity Log",
          href: "/admin/activities",
          icon: Clock,
          keywords: "audit history events",
        },
      ],
    },
    {
      title: "Account",
      items: [
        {
          label: "Profile",
          href: "/admin/profile",
          icon: CircleUser,
          keywords: "account faculty identity",
        },
        {
          label: "Settings",
          href: "/admin/settings",
          icon: Settings,
          keywords: "theme appearance preferences",
        },
      ],
    },
  ];
}

interface SidebarProps {
  roleId?: number;
  userName?: string;
  userEmail?: string;
  isOpen?: boolean;
  onClose?: () => void;
  variant?: "desktop" | "drawer";
}

const Sidebar: React.FC<SidebarProps> = ({
  roleId = UserRole.LECTURER,
  userName,
  userEmail,
  onClose,
  variant = "desktop",
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const handleSignOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };
  const isAdmin = roleId === UserRole.ADMIN;
  const navGroups = getAdminNavGroups(isAdmin);

  const displayName =
    userName?.trim() || (isAdmin ? "Campus Admin" : "Faculty Member");
  const displayEmail = userEmail?.trim() || "";

  const isActive = (item: NavItem) => {
    if (item.href.includes("#")) return false;
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const content = (
    <div
      className={cn(
        "flex h-full flex-col",
        isAdmin ? "bg-rail-bg text-rail-ink" : "bg-surface text-foreground"
      )}
    >
      {/* Masthead */}
      <div
        className={cn(
          "border-b px-4 py-4 shrink-0",
          isAdmin ? "border-rail-border" : "border-border"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <Link
            href="/admin"
            onClick={onClose}
            className="flex items-center gap-2.5 min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[6px]"
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border",
                isAdmin
                  ? "bg-rail-surface text-rail-ink border-rail-border"
                  : "bg-primary-soft text-primary border-primary/30"
              )}
            >
              <Landmark className="h-[18px] w-[18px]" aria-hidden={true} />
            </div>
            <div className="min-w-0">
              <span
                className={cn(
                  "block font-display text-[15px] font-medium leading-tight tracking-tight truncate",
                  isAdmin ? "text-rail-ink" : "text-foreground"
                )}
              >
                AttendIQ · {isAdmin ? "Governance" : "Faculty"}
              </span>
              <span
                className={cn(
                  "block font-mono-tabular text-[10px] uppercase text-muted-foreground mt-0.5 truncate",
                  isAdmin ? "text-rail-muted" : "text-muted-foreground"
                )}
              >
                {isAdmin ? "Academic Registry" : "Teaching Portal"}
              </span>
            </div>
          </Link>

          {variant === "drawer" && onClose ? (
            <button
              type="button"
              onClick={onClose}
              className={cn(
                "inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer",
                isAdmin
                  ? "border-rail-border text-rail-muted hover:text-rail-ink hover:bg-rail-surface"
                  : "border-border text-muted-foreground hover:text-foreground hover:bg-surface-muted"
              )}
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" aria-hidden={true} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Navigation Groups */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        aria-label={isAdmin ? "Campus Admin Navigation" : "Staff Portal Navigation"}
      >
        {navGroups.map((group) => (
          <div key={group.title}>
            <div
              className={cn(
                "px-3 mb-1.5 font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em]",
                isAdmin ? "text-rail-muted/85" : "text-muted-foreground"
              )}
            >
              {group.title}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex min-h-[44px] items-center gap-3 rounded-[6px] px-3 py-2 text-sm font-medium ledger-motion focus-visible:outline-none focus-visible:ring-2",
                        isAdmin
                          ? active
                            ? "bg-rail-active-bg text-rail-ink focus-visible:ring-rail-active-accent"
                            : "text-rail-muted hover:text-rail-ink hover:bg-rail-surface focus-visible:ring-rail-active-accent"
                          : active
                            ? "bg-primary-soft text-primary focus-visible:ring-primary"
                            : "text-muted-foreground hover:text-foreground hover:bg-surface-muted focus-visible:ring-primary"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 ledger-motion",
                          isAdmin
                            ? active
                              ? "text-rail-ink"
                              : "text-rail-muted group-hover:text-rail-ink"
                            : active
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground"
                        )}
                        aria-hidden={true}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div
        className={cn(
          "border-t p-3 space-y-2 shrink-0",
          isAdmin
            ? "border-rail-border bg-rail-surface/55"
            : "border-border bg-surface-muted/40"
        )}
      >
        <div className="flex items-center gap-2.5 px-1">
          <Link
            href="/admin/profile"
            onClick={onClose}
            className={cn(
              "flex flex-1 items-center gap-2.5 min-w-0 min-h-[44px] rounded-[6px] px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 ledger-motion",
              isAdmin
                ? "hover:bg-rail-surface focus-visible:ring-rail-active-accent"
                : "hover:bg-surface-muted focus-visible:ring-primary"
            )}
          >
            <AvatarMonogram
              name={displayName}
              tone={isAdmin ? "neutral" : "secondary"}
              size="sm"
              className={
                isAdmin
                  ? "bg-rail-surface text-rail-ink border-rail-border"
                  : undefined
              }
            />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm font-medium truncate leading-tight",
                  isAdmin ? "text-rail-ink" : "text-foreground"
                )}
              >
                {displayName}
              </p>
              <p
                className={cn(
                  "text-[11px] truncate leading-tight mt-0.5 font-mono-tabular",
                  isAdmin ? "text-rail-muted" : "text-muted-foreground"
                )}
              >
                {displayEmail || (isAdmin ? "admin" : "faculty")}
              </p>
            </div>
          </Link>
          {variant === "drawer" ? <ThemeToggleButton /> : null}
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className={cn(
            "flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 ledger-motion cursor-pointer",
            isAdmin
              ? "border-rail-border bg-rail-surface text-rail-ink hover:bg-status-absent/20 hover:border-status-absent/40 focus-visible:ring-rail-active-accent"
              : "border-border bg-surface text-status-absent hover:bg-status-absent-soft hover:border-status-absent/30 focus-visible:ring-primary"
          )}
        >
          <LogOut className="h-4 w-4" aria-hidden={true} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  if (variant === "drawer") {
    return content;
  }

  return (
    <aside
      className={cn(
        "hidden md:flex md:sticky md:top-0 md:h-dvh md:w-[248px] md:shrink-0 md:flex-col border-r",
        isAdmin
          ? "bg-rail-bg border-rail-border"
          : "bg-surface border-border"
      )}
    >
      {content}
    </aside>
  );
};

export default Sidebar;
