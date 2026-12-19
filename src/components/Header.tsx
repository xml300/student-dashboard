"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Bars3Icon } from "@heroicons/react/24/outline";
import AuthThemeToggle from "@/components/AuthThemeToggle";

type Props = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
};

const ROUTE_TITLES: { prefix: string; title: string }[] = [
  { prefix: "/courses", title: "My Courses" },
  { prefix: "/device", title: "Authorized Device" },
  { prefix: "/attendance", title: "Attendance Check-In" },
  { prefix: "/schedule", title: "Schedule" },
  { prefix: "/profile", title: "Profile" },
  { prefix: "/settings", title: "Settings" },
  { prefix: "/dashboard", title: "Dashboard" },
];

const Header = ({ sidebarOpen, setSidebarOpen }: Props) => {
  const pathname = usePathname();
  const { data: session } = useSession();

  const currentRoute =
    ROUTE_TITLES.find(
      (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    ) || ROUTE_TITLES[ROUTE_TITLES.length - 1];

  const userLabel =
    session?.user?.matricNo || session?.user?.name || "Student";
  const initials = userLabel
    .split(/[\s/]+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-30 h-16 bg-card-background/85 backdrop-blur-md border-b border-border-color px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-controls="sidebar"
          aria-label="Open navigation"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-color text-foreground/80 hover:bg-surface-subtle transition-colors cursor-pointer"
        >
          <Bars3Icon className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link
              href="/dashboard"
              className="hover:text-foreground transition-colors"
            >
              Student
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground truncate">
              {currentRoute.title}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>Portal Active</span>
        </div>

        <AuthThemeToggle />

        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full border border-border-color bg-card-background hover:bg-surface-subtle transition-colors"
          title={userLabel}
        >
          <div className="h-7 w-7 rounded-full bg-primary-accent/15 text-primary-accent font-mono text-xs font-semibold flex items-center justify-center">
            {initials || "ST"}
          </div>
          <span className="hidden md:inline text-xs font-medium font-mono text-foreground max-w-[150px] truncate">
            {userLabel}
          </span>
        </Link>
      </div>
    </header>
  );
};

export default Header;
