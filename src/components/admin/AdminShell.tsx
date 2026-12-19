"use client";

import React, { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import { Bars3Icon } from "@heroicons/react/24/outline";
import { ThemeProvider } from "@/app/ThemeProvider";
import ThemeToggleButton from "@/app/ThemeToggleButton";
import { AuthenticationCheck } from "@/components/AuthenticationCheck";
import AdminSidebar from "@/app/admin/Sidebar";

const ROUTE_TITLES: { prefix: string; title: string; subtitle: string }[] = [
  { prefix: "/admin/courses", title: "Courses", subtitle: "Manage curriculum & enrollments" },
  { prefix: "/admin/attendance-reports", title: "Attendance Reports", subtitle: "Analytics, filtering & exports" },
  { prefix: "/admin/devices", title: "Devices", subtitle: "Authorized attendance hardware" },
  { prefix: "/admin/schedule", title: "Schedule", subtitle: "Lecture timetable & sessions" },
  { prefix: "/admin/activities", title: "Activity Log", subtitle: "System & lecturer audit trail" },
  { prefix: "/admin/profile", title: "Profile", subtitle: "Lecturer account & assignments" },
  { prefix: "/admin/settings", title: "Settings", subtitle: "Portal branding & preferences" },
  { prefix: "/admin", title: "Dashboard", subtitle: "Institutional attendance overview" },
];

function AdminTopBar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const currentRoute =
    ROUTE_TITLES.find((r) =>
      r.prefix === "/admin"
        ? pathname === "/admin"
        : pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    ) || ROUTE_TITLES[ROUTE_TITLES.length - 1];

  const userName = session?.user?.name || "Admin";
  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-30 h-16 bg-card-background/85 backdrop-blur-md border-b border-border-color px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-color text-foreground/80 hover:bg-surface-subtle transition-colors"
          aria-label="Open navigation"
        >
          <Bars3Icon className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/admin" className="hover:text-foreground transition-colors">
              Admin
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground truncate">{currentRoute.title}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>System Online</span>
        </div>

        <ThemeToggleButton />

        <Link
          href="/admin/profile"
          className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full border border-border-color bg-card-background hover:bg-surface-subtle transition-colors"
          title="View profile"
        >
          <div className="h-7 w-7 rounded-full bg-primary-accent/15 text-primary-accent font-mono text-xs font-semibold flex items-center justify-center">
            {initials || "AD"}
          </div>
          <span className="hidden md:inline text-xs font-medium text-foreground max-w-[120px] truncate">
            {userName}
          </span>
        </Link>
      </div>
    </header>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <ThemeProvider>
      <SessionProvider>
        <AuthenticationCheck />
        <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
          <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <AdminTopBar onOpenSidebar={() => setSidebarOpen(true)} />
            <main className="flex-1 overflow-y-auto">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                {children}
              </div>
            </main>
          </div>
        </div>
      </SessionProvider>
    </ThemeProvider>
  );
}
