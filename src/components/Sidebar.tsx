"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  HomeIcon,
  BookOpenIcon,
  DevicePhoneMobileIcon,
  ArrowRightOnRectangleIcon,
  XMarkIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";

type Props = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
};

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  exact?: boolean;
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: HomeIcon, exact: true },
    ],
  },
  {
    title: "Academics",
    items: [{ name: "My Courses", href: "/courses", icon: BookOpenIcon }],
  },
  {
    title: "Verification",
    items: [
      {
        name: "Authorized Device",
        href: "/device",
        icon: DevicePhoneMobileIcon,
      },
    ],
  },
];

const Sidebar = ({ sidebarOpen, setSidebarOpen }: Props) => {
  const pathname = usePathname();
  const { data: session } = useSession();

  const userLabel =
    session?.user?.matricNo || session?.user?.name || "Student";
  const initials = userLabel
    .split(/[\s/]+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] z-40 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-card-background border-r border-border-color transform transition-transform duration-200 ease-out lg:static lg:translate-x-0 lg:z-auto lg:shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-border-color shrink-0">
          <Link
            href="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 group"
          >
            <div className="h-9 w-9 rounded-xl bg-primary-accent text-white flex items-center justify-center shadow-sm shadow-primary-accent/25">
              <AcademicCapIcon className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-sm font-bold tracking-tight text-foreground leading-none">
                AttendIQ
              </span>
              <span className="text-[11px] font-medium text-muted-foreground mt-1 leading-none">
                Student Portal
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-controls="sidebar"
            aria-expanded={sidebarOpen}
            className="lg:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-subtle transition-colors"
            aria-label="Close navigation"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
          aria-label="Student Navigation"
        >
          {navGroups.map((group) => (
            <div key={group.title}>
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {group.title}
              </div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isActive(item);
                  return (
                    <li key={item.name}>
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                          active
                            ? "bg-primary-accent/10 text-primary-accent"
                            : "text-muted-foreground hover:text-foreground hover:bg-surface-subtle"
                        }`}
                      >
                        <item.icon
                          className={`h-5 w-5 shrink-0 transition-colors ${
                            active
                              ? "text-primary-accent"
                              : "text-muted-foreground group-hover:text-foreground"
                          }`}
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

        {/* User Profile & Logout */}
        <div className="p-3 border-t border-border-color shrink-0 space-y-2">
          <div className="flex items-center gap-3 px-2.5 py-2 rounded-lg bg-surface-subtle/60 border border-border-color/60">
            <div className="h-8 w-8 rounded-full bg-primary-accent/15 text-primary-accent font-mono text-xs font-semibold flex items-center justify-center shrink-0">
              {initials || "ST"}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground truncate font-mono">
                {userLabel}
              </div>
              <div className="text-[11px] text-muted-foreground leading-tight">
                Student
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <ArrowRightOnRectangleIcon className="h-4.5 w-4.5 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
