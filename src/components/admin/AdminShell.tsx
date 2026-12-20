"use client";

import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  CornerDownLeft,
  LayoutDashboard,
  MoreHorizontal,
  Search,
  X,
} from "lucide-react";
import ThemeToggleButton from "@/app/ThemeToggleButton";
import { AuthenticationCheck } from "@/components/AuthenticationCheck";
import AdminSidebar, { getAdminNavGroups, NavItem } from "@/app/admin/Sidebar";
import { AvatarMonogram, RoleBadge } from "@/components/CivicPrimitives";
import { UserRole } from "@/types/auth";
import { cn } from "@/lib/utils";

interface RouteMeta {
  prefix: string;
  adminTitle: string;
  staffTitle: string;
}

const ROUTE_TITLES: RouteMeta[] = [
  { prefix: "/admin/courses", adminTitle: "All Courses", staffTitle: "My Courses" },
  {
    prefix: "/admin/attendance-reports",
    adminTitle: "Attendance Reports",
    staffTitle: "Course Reports",
  },
  { prefix: "/admin/devices", adminTitle: "Campus Devices", staffTitle: "My Devices" },
  { prefix: "/admin/schedule", adminTitle: "Master Schedule", staffTitle: "My Schedule" },
  { prefix: "/admin/activities", adminTitle: "System Activity", staffTitle: "Activity Log" },
  { prefix: "/admin/profile", adminTitle: "Profile", staffTitle: "Profile" },
  { prefix: "/admin/settings", adminTitle: "Settings", staffTitle: "Settings" },
  { prefix: "/admin", adminTitle: "Campus Overview", staffTitle: "Teaching Overview" },
];

const BOTTOM_TABS = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Courses", href: "/admin/courses", icon: BookOpen, exact: false },
  { label: "Reports", href: "/admin/attendance-reports", icon: BarChart3, exact: false },
  { label: "Schedule", href: "/admin/schedule", icon: CalendarDays, exact: false },
];

function getMobileBackTarget(pathname: string): { href: string; label: string } | null {
  const parts = pathname.split("/").filter(Boolean); // ["admin", ...]
  if (parts.length < 3 || parts[0] !== "admin") return null;

  if (parts[1] === "courses") {
    if (parts.length === 3) return { href: "/admin/courses", label: "Courses" };
    if (parts.length === 4) {
      return { href: `/admin/courses/${parts[2]}`, label: decodeURIComponent(parts[2]) };
    }
    if (parts.length >= 5) {
      return {
        href: `/admin/courses/${parts[2]}/${parts[3]}`,
        label: parts[3].charAt(0).toUpperCase() + parts[3].slice(1),
      };
    }
  }

  if (parts[1] === "devices" && parts.length >= 3) {
    return { href: "/admin/devices", label: "Devices" };
  }

  return { href: `/admin/${parts[1]}`, label: "Back" };
}

function trapFocus(container: HTMLElement | null, e: KeyboardEvent) {
  if (e.key !== "Tab" || !container) return;
  const focusable = Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);

  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (e.shiftKey && (active === first || !container.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !container.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

export interface AdminShellProps {
  children: ReactNode;
  roleId?: number;
  userName?: string;
  userEmail?: string;
}

function AdminShellInner({
  children,
  roleId: propRoleId,
  userName: propUserName,
  userEmail: propUserEmail,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandIndex, setCommandIndex] = useState(0);

  const lastDrawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerPanelRef = useRef<HTMLDivElement | null>(null);
  const wasDrawerOpenRef = useRef(false);

  const lastCommandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const commandPanelRef = useRef<HTMLDivElement | null>(null);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const wasCommandOpenRef = useRef(false);

  const resolvedRoleId = session?.user?.roleId ?? propRoleId ?? UserRole.LECTURER;
  const isAdmin = resolvedRoleId === UserRole.ADMIN;
  const resolvedName =
    session?.user?.name ||
    propUserName ||
    (isAdmin ? "Campus Admin" : "Faculty Member");
  const resolvedEmail = session?.user?.email || propUserEmail || "";

  const currentRoute =
    ROUTE_TITLES.find((r) =>
      r.prefix === "/admin"
        ? pathname === "/admin"
        : pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    ) || ROUTE_TITLES[ROUTE_TITLES.length - 1];

  const pageTitle = isAdmin ? currentRoute.adminTitle : currentRoute.staffTitle;
  const backTarget = getMobileBackTarget(pathname);

  const commandItems = useMemo(() => {
    const groups = getAdminNavGroups(isAdmin);
    const all: (NavItem & { group: string })[] = [];
    for (const group of groups) {
      for (const item of group.items) {
        all.push({ ...item, group: group.title });
      }
    }
    const q = commandQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords ?? "").toLowerCase().includes(q)
    );
  }, [isAdmin, commandQuery]);

  const openMobileMenu = useCallback((trigger: HTMLButtonElement | null) => {
    lastDrawerTriggerRef.current = trigger;
    setMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  const openCommandPalette = useCallback((trigger: HTMLButtonElement | null) => {
    lastCommandTriggerRef.current = trigger;
    setCommandQuery("");
    setCommandIndex(0);
    setCommandOpen(true);
  }, []);

  const closeCommandPalette = useCallback(() => {
    setCommandOpen(false);
  }, []);

  const navigateFromCommand = useCallback(
    (href: string) => {
      setCommandOpen(false);
      router.push(href);
    },
    [router]
  );

  const isTabActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const moreRouteActive =
    pathname.startsWith("/admin/devices") ||
    pathname.startsWith("/admin/activities") ||
    pathname.startsWith("/admin/profile") ||
    pathname.startsWith("/admin/settings");

  useEffect(() => {
    setMobileMenuOpen(false);
    setCommandOpen(false);
  }, [pathname]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandQuery("");
        setCommandIndex(0);
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // Mobile drawer focus trap + Escape + restore focus
  useEffect(() => {
    if (mobileMenuOpen) {
      wasDrawerOpenRef.current = true;
      const frame = window.requestAnimationFrame(() => {
        const closeBtn = drawerPanelRef.current?.querySelector<HTMLButtonElement>(
          'button[aria-label="Close navigation menu"]'
        );
        closeBtn?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setMobileMenuOpen(false);
          return;
        }
        trapFocus(drawerPanelRef.current, e);
      };

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        window.cancelAnimationFrame(frame);
        document.body.style.overflow = previousOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (wasDrawerOpenRef.current) {
      wasDrawerOpenRef.current = false;
      const trigger = lastDrawerTriggerRef.current;
      if (trigger && trigger.isConnected) trigger.focus();
    }
  }, [mobileMenuOpen]);

  // Command palette focus trap + Escape + Arrow navigation + restore focus
  useEffect(() => {
    if (commandOpen) {
      wasCommandOpenRef.current = true;
      const frame = window.requestAnimationFrame(() => {
        commandInputRef.current?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setCommandOpen(false);
          return;
        }
        trapFocus(commandPanelRef.current, e);
      };

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        window.cancelAnimationFrame(frame);
        document.body.style.overflow = previousOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (wasCommandOpenRef.current) {
      wasCommandOpenRef.current = false;
      const trigger = lastCommandTriggerRef.current;
      if (trigger && trigger.isConnected) trigger.focus();
    }
  }, [commandOpen]);

  useEffect(() => {
    setCommandIndex(0);
  }, [commandQuery]);

  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (commandItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCommandIndex((prev) => (prev + 1) % commandItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCommandIndex((prev) => (prev - 1 + commandItems.length) % commandItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = commandItems[commandIndex] ?? commandItems[0];
      if (target) navigateFromCommand(target.href);
    }
  };

  return (
    <div
      data-portal={isAdmin ? "admin" : "staff"}
      className="flex min-h-dvh w-full bg-bg text-foreground border-t-[3px] border-portal-top-rule"
    >
      {/* WCAG 2.4.1 Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] btn-primary"
      >
        Skip to main content
      </a>

      {/* Sticky Desktop Left Rail (248px) */}
      <AdminSidebar
        variant="desktop"
        roleId={resolvedRoleId}
        userName={resolvedName}
        userEmail={resolvedEmail}
      />

      {/* Mobile Slide-Over Drawer — conditionally mounted ONLY when open */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={isAdmin ? "Campus Admin menu" : "Staff Portal menu"}
        >
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <div
            ref={drawerPanelRef}
            className={cn(
              "relative z-10 flex h-full w-[min(288px,85vw)] flex-col border-r shadow-xl",
              isAdmin
                ? "border-rail-border bg-rail-bg"
                : "border-border bg-surface"
            )}
          >
            <AdminSidebar
              variant="drawer"
              roleId={resolvedRoleId}
              userName={resolvedName}
              userEmail={resolvedEmail}
              onClose={closeMobileMenu}
            />
          </div>
        </div>
      ) : null}

      {/* Role-Scoped Quick-Jump Command Dialog (Cmd+K / Ctrl+K) */}
      {commandOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh] bg-ink/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-jump-title"
          onClick={closeCommandPalette}
        >
          <div
            ref={commandPanelRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[8px] border border-border-strong bg-surface shadow-xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <label htmlFor="quick-jump-input" id="quick-jump-title" className="sr-only">
                {isAdmin ? "Jump to Governance page" : "Jump to Faculty page"}
              </label>
              <input
                ref={commandInputRef}
                id="quick-jump-input"
                type="text"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                onKeyDown={handleCommandKeyDown}
                placeholder={
                  isAdmin
                    ? "Jump to campus governance view…"
                    : "Jump to faculty teaching view…"
                }
                className="flex-1 bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={closeCommandPalette}
                aria-label="Close quick jump"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[320px] overflow-y-auto p-2">
              {commandItems.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No matching destinations for “{commandQuery}”.
                </p>
              ) : (
                <ul role="listbox" aria-label="Destinations" className="space-y-0.5">
                  {commandItems.map((item, idx) => {
                    const Icon = item.icon;
                    const highlighted = idx === commandIndex;
                    return (
                      <li key={item.href} role="option" aria-selected={highlighted}>
                        <button
                          type="button"
                          onMouseEnter={() => setCommandIndex(idx)}
                          onClick={() => navigateFromCommand(item.href)}
                          className={cn(
                            "flex w-full min-h-[44px] items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left text-sm ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                            highlighted
                              ? "bg-primary-soft text-primary"
                              : "text-foreground hover:bg-surface-muted"
                          )}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                            <span className="font-medium truncate">{item.label}</span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-[10px] uppercase text-muted-foreground">
                              {item.group}
                            </span>
                            {highlighted ? (
                              <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface-muted/50 px-3.5 py-2 text-[11px] font-mono-tabular text-muted-foreground">
              <span>{isAdmin ? "SCOPE: CAMPUS GOVERNANCE" : "SCOPED: ASSIGNED MODULES"}</span>
              <span>↑↓ navigate · ↵ open · Esc close</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content Column — Natural Document Scroll */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Desktop Sticky Top Bar */}
        <header className="hidden md:flex sticky top-0 z-30 h-14 items-center justify-between gap-4 border-b border-border bg-surface/95 px-6 lg:px-8 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/admin"
              className="font-mono-tabular text-xs uppercase text-muted-foreground hover:text-foreground ledger-motion whitespace-nowrap"
            >
              {isAdmin ? "Governance" : "Faculty"}
            </Link>
            <span className="text-border-strong text-xs" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-medium text-foreground truncate">
              {pageTitle}
            </span>
            <span className="hidden xl:inline-flex items-center ml-2 rounded-[4px] border border-border bg-surface-muted px-2 py-0.5 font-mono-tabular text-[10px] uppercase text-muted-foreground whitespace-nowrap">
              {isAdmin
                ? "SCOPE: ALL DEPARTMENTS · ACADEMIC REGISTRY"
                : "SCOPED: ASSIGNED MODULES ONLY"}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => openCommandPalette(e.currentTarget)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[6px] border border-border bg-surface-muted/60 px-3 text-xs text-muted-foreground hover:text-foreground hover:border-border-strong hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer"
              aria-label="Open quick jump palette"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Jump to…</span>
              <kbd className="rounded-[3px] border border-border bg-surface px-1.5 py-0.5 font-mono-tabular text-[10px] text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            <ThemeToggleButton />

            <Link
              href="/admin/profile"
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[6px] border border-border bg-surface px-2 py-1 hover:bg-surface-muted hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion"
              title="Open profile"
            >
              <AvatarMonogram
                name={resolvedName}
                tone={isAdmin ? "neutral" : "secondary"}
                size="xs"
              />
              <span className="hidden lg:inline text-xs font-medium text-foreground max-w-[140px] truncate">
                {resolvedName}
              </span>
            </Link>
          </div>
        </header>

        {/* Mobile Compact Top Bar — Contextual Back on nested routes, no duplicate hamburger */}
        <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur-sm">
          <div className="flex items-center gap-2 min-w-0">
            {backTarget ? (
              <Link
                href={backTarget.href}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[96px] truncate">{backTarget.label}</span>
              </Link>
            ) : (
              <RoleBadge
                role={isAdmin ? "admin" : "lecturer"}
                label={isAdmin ? "Admin" : "Staff"}
                size="sm"
                className={
                  isAdmin
                    ? "bg-rail-bg text-rail-ink border-rail-border"
                    : undefined
                }
              />
            )}
            <span className="font-display text-[15px] font-medium text-foreground truncate">
              {pageTitle}
            </span>
          </div>

          <ThemeToggleButton />
        </header>

        {/* Workspace Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 focus:outline-none"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Tab Bar with Tactile Active Icon Pill */}
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-sm safe-bottom"
        >
          <div className="grid grid-cols-5 items-stretch px-1 py-1">
            {BOTTOM_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = isTabActive(tab.href, tab.exact);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] px-1 py-1 text-[11px] ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground font-medium hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex items-center justify-center rounded-full px-3 py-1 ledger-motion",
                      active ? "bg-primary-soft text-primary" : "bg-transparent"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  </span>
                  <span className="leading-none truncate">{tab.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={(e) => openMobileMenu(e.currentTarget)}
              aria-expanded={mobileMenuOpen}
              className={cn(
                "flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] px-1 py-1 text-[11px] ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary cursor-pointer",
                mobileMenuOpen || moreRouteActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground font-medium hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "inline-flex items-center justify-center rounded-full px-3 py-1 ledger-motion",
                  mobileMenuOpen || moreRouteActive
                    ? "bg-primary-soft text-primary"
                    : "bg-transparent"
                )}
              >
                <MoreHorizontal className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              </span>
              <span className="leading-none">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}

export default function AdminShell(props: AdminShellProps) {
  return (
    <SessionProvider>
      <AuthenticationCheck />
      <AdminShellInner {...props} />
    </SessionProvider>
  );
}
