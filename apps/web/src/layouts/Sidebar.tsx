import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  User,
  Settings,
  LogOut,
  X,
  GraduationCap,
} from "lucide-react";
import Link from "@/components/Link";
import { useAuth } from "@/hooks/useAuth";
import { useSlotRegistry } from "@/hooks/useSlots";
import type { StudentNavContribution } from "@/lib/moduleTypes";
import { AvatarMonogram } from "@/components/CivicPrimitives";
import AuthThemeToggle from "@/components/AuthThemeToggle";

type Props = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
};

const CORE_STUDENT_NAV: StudentNavContribution[] = [
  {
    group: "Overview",
    name: "Dashboard",
    shortName: "Home",
    href: "/dashboard",
    icon: Home,
    exact: true,
    order: 0,
    mobileBottomTab: true,
  },
  {
    group: "Account",
    name: "Profile",
    shortName: "Profile",
    href: "/profile",
    icon: User,
    order: 90,
    mobileBottomTab: true,
  },
  {
    group: "Account",
    name: "Settings",
    href: "/settings",
    icon: Settings,
    order: 100,
    mobileDrawerSecondary: true,
  },
];

const GROUP_ORDER: Array<StudentNavContribution["group"]> = [
  "Overview",
  "Academics",
  "Account",
];

const Sidebar = ({ sidebarOpen, setSidebarOpen }: Props) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { studentNav } = useSlotRegistry();

  const { desktopGroups, mobileBottomTabs, drawerSecondary } = useMemo(() => {
    const merged = [...CORE_STUDENT_NAV, ...studentNav].sort(
      (a, b) => (a.order ?? 50) - (b.order ?? 50)
    );

    const groups = GROUP_ORDER.map((title) => ({
      title,
      items: merged.filter((item) => item.group === title),
    })).filter((g) => g.items.length > 0);

    return {
      desktopGroups: groups,
      mobileBottomTabs: merged.filter((item) => item.mobileBottomTab),
      drawerSecondary: merged.filter((item) => item.mobileDrawerSecondary),
    };
  }, [studentNav]);

  const displayName = user?.name || "Student";

  const handleSignOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const isActive = (item: StudentNavContribution) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <>
      <aside
        aria-label="Student navigation rail"
        className="hidden md:flex md:sticky md:top-0 md:h-dvh md:w-[240px] md:shrink-0 md:flex-col bg-surface border-r border-border"
      >
        <div className="px-4 py-4 border-b border-border shrink-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="h-9 w-9 rounded-[6px] bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="font-display text-lg font-medium tracking-tight text-foreground block leading-none">
                AttendIQ
              </span>
              <span className="font-mono-tabular text-[10px] uppercase text-muted-foreground block mt-1 leading-none">
                Student Portal
              </span>
            </div>
          </Link>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
          aria-label="Student Navigation"
        >
          {desktopGroups.map((group) => (
            <div key={group.title}>
              <div className="px-2.5 mb-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                {group.title}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`group flex min-h-[42px] items-center gap-2.5 px-2.5 py-2 rounded-[6px] text-sm font-medium ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          active
                            ? "bg-primary-soft text-primary font-semibold"
                            : "text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-border shrink-0 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-[6px] bg-surface-muted border border-border">
            <AvatarMonogram name={displayName} size="sm" tone="primary" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground truncate">
                {displayName}
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight truncate">
                Undergraduate Student
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 px-3 py-2 rounded-[6px] border border-border bg-surface text-sm font-medium text-muted-foreground hover:text-status-absent hover:bg-status-absent-soft hover:border-status-absent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Student menu"
        >
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />

          <aside
            id="student-mobile-drawer"
            className="fixed inset-y-0 left-0 z-10 w-[280px] max-w-[85vw] flex flex-col bg-surface border-r border-border shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-border shrink-0">
              <Link
                href="/dashboard"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <div className="h-9 w-9 rounded-[6px] bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="font-display text-lg font-medium tracking-tight text-foreground block leading-none">
                    AttendIQ
                  </span>
                  <span className="font-mono-tabular text-[10px] uppercase text-muted-foreground block mt-1 leading-none">
                    Student Portal
                  </span>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-border flex items-center justify-end gap-2">
              <AuthThemeToggle />
            </div>

            <nav
              className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
              aria-label="Mobile navigation"
            >
              {drawerSecondary.length > 0 && (
                <div>
                  <div className="px-2.5 mb-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    Quick Access
                  </div>
                  <ul className="space-y-1">
                    {drawerSecondary.map((item) => {
                      const active = isActive(item);
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setSidebarOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-[44px] items-center gap-3 px-3 py-2.5 rounded-[6px] text-sm font-medium ledger-motion ${
                              active
                                ? "bg-primary-soft text-primary font-semibold"
                                : "text-foreground hover:bg-surface-muted"
                            }`}
                          >
                            <Icon
                              className="h-4.5 w-4.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item.name}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div>
                <div className="px-2.5 mb-1.5 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                  Portal
                </div>
                <ul className="space-y-1">
                  {mobileBottomTabs.map((item) => {
                    const active = isActive(item);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setSidebarOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex min-h-[44px] items-center gap-3 px-3 py-2.5 rounded-[6px] text-sm font-medium ledger-motion ${
                            active
                              ? "bg-primary-soft text-primary font-semibold"
                              : "text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                          }`}
                        >
                          <Icon
                            className="h-4.5 w-4.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>

            <div className="p-3 border-t border-border safe-bottom space-y-2 shrink-0">
              <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-[6px] bg-surface-muted border border-border">
                <AvatarMonogram name={displayName} size="sm" tone="primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground truncate">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Undergraduate Student
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] border border-status-absent/25 bg-status-absent-soft text-sm font-medium text-status-absent hover:bg-status-absent/15 ledger-motion cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <nav
        aria-label="Student bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur-md safe-bottom"
      >
        <ul
          className="grid items-stretch"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, mobileBottomTabs.length)}, minmax(0, 1fr))`,
          }}
        >
          {mobileBottomTabs.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 min-h-[60px] min-w-[44px] px-1 py-1.5 text-[11px] ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground font-medium hover:text-foreground"
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-3 py-1 ledger-motion ${
                      active ? "bg-primary-soft text-primary" : ""
                    }`}
                  >
                    <Icon
                      className="h-[18px] w-[18px] shrink-0"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="leading-none truncate max-w-full">
                    {item.shortName ?? item.name}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
};

export default Sidebar;
