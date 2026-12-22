import React, {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CornerDownLeft,
  LayoutDashboard,
  MoreHorizontal,
  Search,
  X,
} from "lucide-react";
import { UserRole } from "@attendiq/shared";
import Link from "@/components/Link";
import { useAuth } from "@/hooks/useAuth";
import { useSlotRegistry } from "@/hooks/useSlots";
import ThemeToggleButton from "@/components/ThemeToggleButton";
import { AuthenticationCheck } from "@/components/AuthenticationCheck";
import AdminSidebar, { buildAdminNavGroups, NavItem } from "./AdminSidebar";
import { AvatarMonogram } from "@/components/CivicPrimitives";
import { cn } from "@/utils/cn";

function getMobileBackTarget(
  pathname: string
): { href: string; label: string } | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 3 || parts[0] !== "admin") return null;
  if (parts.length === 3) {
    return {
      href: `/admin/${parts[1]}`,
      label: parts[1].charAt(0).toUpperCase() + parts[1].slice(1),
    };
  }
  return {
    href: `/admin/${parts[1]}/${parts[2]}`,
    label: decodeURIComponent(parts[2]),
  };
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
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { adminNav } = useSlotRegistry();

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

  const resolvedRoleId = user?.roleId ?? propRoleId ?? UserRole.LECTURER;
  const isAdmin = resolvedRoleId === UserRole.ADMIN;
  const resolvedName =
    user?.name ||
    propUserName ||
    (isAdmin ? "Campus Admin" : "Faculty Member");
  const resolvedEmail = user?.email || propUserEmail || "";

  const navGroups = useMemo(
    () => buildAdminNavGroups(isAdmin, adminNav),
    [isAdmin, adminNav]
  );

  const bottomTabs = useMemo(() => {
    const overview = {
      label: "Overview",
      href: "/admin",
      icon: LayoutDashboard,
      exact: true,
    };
    const moduleTabs = adminNav
      .filter(
        (item) =>
          item.mobileTab &&
          (isAdmin
            ? item.scope === "admin" || item.scope === "both"
            : item.scope === "staff" || item.scope === "both")
      )
      .slice(0, 3)
      .map((item) => ({
        label: item.shortLabel ?? item.label,
        href: item.href,
        icon: item.icon,
        exact: Boolean(item.exact),
      }));
    return [overview, ...moduleTabs];
  }, [adminNav, isAdmin]);

  const pageTitle = useMemo(() => {
    const flatItems = navGroups.flatMap((g) => g.items);
    const match = flatItems.find((item) =>
      item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    );
    return match?.label ?? (isAdmin ? "Campus Overview" : "Teaching Overview");
  }, [navGroups, pathname, isAdmin]);

  const backTarget = getMobileBackTarget(pathname);

  const commandItems = useMemo(() => {
    const all: (NavItem & { group: string })[] = [];
    for (const group of navGroups) {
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
  }, [navGroups, commandQuery]);

  const openMobileMenu = useCallback((trigger: HTMLButtonElement | null) => {
    lastDrawerTriggerRef.current = trigger;
    setMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  const openCommandPalette = useCallback((trigger: HTMLButtonElement | null) => {
    lastCommandTriggerRef.current = trigger;
    setCommandQuery("");
    setCommandIndex(0);
    setCommandOpen(true);
  }, []);

  const closeCommandPalette = useCallback(() => setCommandOpen(false), []);

  const navigateFromCommand = useCallback(
    (href: string) => {
      setCommandOpen(false);
      navigate(href);
    },
    [navigate]
  );

  const isTabActive = (href: string, exact: boolean) =>
    exact
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const moreRouteActive = !bottomTabs.some((t) =>
    isTabActive(t.href, t.exact)
  );

  useEffect(() => {
    setMobileMenuOpen(false);
    setCommandOpen(false);
  }, [pathname]);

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

  useEffect(() => {
    if (mobileMenuOpen) {
      wasDrawerOpenRef.current = true;
      const frame = window.requestAnimationFrame(() => {
        const closeBtn =
          drawerPanelRef.current?.querySelector<HTMLButtonElement>(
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
      lastDrawerTriggerRef.current?.focus();
    }
  }, [mobileMenuOpen]);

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
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setCommandIndex((prev) =>
            commandItems.length === 0 ? 0 : (prev + 1) % commandItems.length
          );
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setCommandIndex((prev) =>
            commandItems.length === 0
              ? 0
              : (prev - 1 + commandItems.length) % commandItems.length
          );
          return;
        }
        if (e.key === "Enter" && commandItems[commandIndex]) {
          e.preventDefault();
          navigateFromCommand(commandItems[commandIndex].href);
          return;
        }
        trapFocus(commandPanelRef.current, e);
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => {
        window.cancelAnimationFrame(frame);
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (wasCommandOpenRef.current) {
      wasCommandOpenRef.current = false;
      lastCommandTriggerRef.current?.focus();
    }
  }, [commandOpen, commandItems, commandIndex, navigateFromCommand]);

  return (
    <div
      data-portal={isAdmin ? "admin" : "staff"}
      className="flex min-h-dvh w-full overflow-x-clip bg-bg text-foreground border-t-[3px] border-portal-top-rule"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary"
      >
        Skip to main content
      </a>

      <AdminSidebar
        roleId={resolvedRoleId}
        userName={resolvedName}
        userEmail={resolvedEmail}
        variant="desktop"
      />

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Portal navigation"
        >
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <div
            ref={drawerPanelRef}
            className="fixed inset-y-0 left-0 z-10 w-[280px] max-w-[85vw] shadow-xl"
          >
            <AdminSidebar
              roleId={resolvedRoleId}
              userName={resolvedName}
              userEmail={resolvedEmail}
              onClose={closeMobileMenu}
              variant="drawer"
            />
          </div>
        </div>
      ) : null}

      {commandOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Quick jump navigation"
        >
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={closeCommandPalette}
            aria-hidden="true"
          />
          <div
            ref={commandPanelRef}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[8px] border border-border bg-surface shadow-xl"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
              <Search
                className="h-4 w-4 text-muted-foreground shrink-0"
                aria-hidden="true"
              />
              <input
                ref={commandInputRef}
                type="search"
                value={commandQuery}
                onChange={(e) => {
                  setCommandQuery(e.target.value);
                  setCommandIndex(0);
                }}
                placeholder="Jump to page…"
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={closeCommandPalette}
                aria-label="Close quick jump"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-muted-foreground hover:text-foreground hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5">
              {commandItems.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  No matching pages found.
                </p>
              ) : (
                <ul>
                  {commandItems.map((item, idx) => {
                    const Icon = item.icon;
                    const highlighted = idx === commandIndex;
                    return (
                      <li key={item.href}>
                        <button
                          type="button"
                          onMouseEnter={() => setCommandIndex(idx)}
                          onClick={() => navigateFromCommand(item.href)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-[6px] px-3 py-2.5 text-left text-sm ledger-motion cursor-pointer",
                            highlighted
                              ? "bg-primary-soft text-primary"
                              : "text-foreground hover:bg-surface-muted"
                          )}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className="h-4 w-4 shrink-0"
                              aria-hidden={true}
                            />
                            <span className="font-medium truncate">
                              {item.label}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-[10px] uppercase text-muted-foreground">
                              {item.group}
                            </span>
                            {highlighted ? (
                              <CornerDownLeft
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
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
              <span>
                {isAdmin
                  ? "SCOPE: CAMPUS GOVERNANCE"
                  : "SCOPED: ASSIGNED PORTAL"}
              </span>
              <span>↑↓ navigate · ↵ open · Esc close</span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col min-w-0">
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

        <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur-sm">
          <div className="flex items-center gap-2 min-w-0">
            {backTarget ? (
              <Link
                href={backTarget.href}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[96px] truncate">
                  {backTarget.label}
                </span>
              </Link>
            ) : null}
            <span className="font-display text-[15px] font-medium text-foreground truncate">
              {pageTitle}
            </span>
          </div>

          <ThemeToggleButton />
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 focus:outline-none"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10">
            {children}
          </div>
        </main>

        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-sm safe-bottom"
        >
          <div
            className="grid items-stretch px-1 py-1"
            style={{
              gridTemplateColumns: `repeat(${bottomTabs.length + 1}, minmax(0, 1fr))`,
            }}
          >
            {bottomTabs.map((tab) => {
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
                    <Icon
                      className="h-[18px] w-[18px] shrink-0"
                      aria-hidden="true"
                    />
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
                <MoreHorizontal
                  className="h-[18px] w-[18px] shrink-0"
                  aria-hidden="true"
                />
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
    <>
      <AuthenticationCheck />
      <AdminShellInner {...props} />
    </>
  );
}
