"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Menu } from "lucide-react";
import AuthThemeToggle from "@/components/AuthThemeToggle";
import { AvatarMonogram } from "@/components/CivicPrimitives";

type Props = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
};

const ROUTE_TITLES: { prefix: string; title: string }[] = [
  { prefix: "/courses", title: "Courses" },
  { prefix: "/schedule", title: "Schedule" },
  { prefix: "/activities", title: "Activities" },
  { prefix: "/device", title: "Authorized Device" },
  { prefix: "/attendance", title: "Check-In" },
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

  const displayName = session?.user?.name || "Student";

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-surface/95 backdrop-blur-md border-b border-border px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-controls="student-mobile-drawer"
          aria-expanded={sidebarOpen}
          aria-label="Open menu"
          className="md:hidden inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Mobile compact title */}
        <div className="md:hidden min-w-0">
          <p className="font-display text-lg font-medium tracking-tight text-foreground truncate leading-tight">
            {currentRoute.title}
          </p>
        </div>

        {/* Desktop breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="hidden md:flex items-center gap-2 text-xs text-muted-foreground min-w-0"
        >
          <Link
            href="/dashboard"
            className="hover:text-foreground ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
          >
            Student Portal
          </Link>
          <span aria-hidden="true" className="text-border-strong">
            /
          </span>
          <span className="font-medium text-foreground truncate">
            {currentRoute.title}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase text-muted-foreground">
          <span
            className="h-1.5 w-1.5 rounded-full bg-border-strong"
            aria-hidden="true"
          />
          <span>Term 2026</span>
        </span>

        <AuthThemeToggle />

        <Link
          href="/profile"
          className="hidden md:inline-flex min-h-[44px] items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-[6px] border border-border bg-surface hover:bg-surface-muted hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion"
          title={`View profile for ${displayName}`}
        >
          <AvatarMonogram name={displayName} size="xs" tone="primary" />
          <span className="text-xs font-medium text-foreground max-w-[140px] truncate">
            {displayName}
          </span>
        </Link>
      </div>
    </header>
  );
};

export default Header;
