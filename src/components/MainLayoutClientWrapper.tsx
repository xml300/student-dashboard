"use client";

import Link from "next/link";
import Image from "next/image";
import StudentSidebar from "@/app/Sidebar";
import AdminSidebar from "@/app/admin/Sidebar";
import ThemeToggleButton from "@/app/ThemeToggleButton";
import { Menu } from "lucide-react";
import { SessionProvider } from "next-auth/react";
import { ReactNode, useState } from "react";
import { AuthenticationCheck } from "./AuthenticationCheck";
import { AvatarMonogram } from "./CivicPrimitives";

export default function MainLayoutClientWrapper({
  children,
  isAdmin = false,
}: {
  children: ReactNode;
  isAdmin?: boolean;
}) {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const Sidebar = isAdmin ? AdminSidebar : StudentSidebar;

  return (
    <SessionProvider>
      <AuthenticationCheck />
      <header className="bg-surface/95 backdrop-blur-sm flex items-center justify-between h-16 px-4 md:px-6 lg:px-8 border-b border-border fixed top-0 left-0 right-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            className="md:hidden inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setSidebarOpen(!isSidebarOpen)}
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link
            className="flex items-center gap-2.5 min-w-0"
            href="/"
            aria-label="Go to homepage"
          >
            <Image
              src="/file.svg"
              alt="AttendIQ Logo"
              width={28}
              height={28}
              className="shrink-0 dark:invert"
              priority
            />
            <span className="font-display text-lg md:text-xl font-medium text-foreground tracking-tight truncate">
              AttendIQ
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggleButton />
          {isAdmin ? (
            <Link
              href="/admin/profile"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Open staff profile"
            >
              <AvatarMonogram initials="ADM" tone="primary" size="sm" />
            </Link>
          ) : (
            <Link
              href="/profile"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Open student profile"
            >
              <AvatarMonogram initials="ST" tone="primary" size="sm" />
            </Link>
          )}
        </div>
      </header>
      <div className="flex min-h-screen bg-background text-foreground pt-16">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </SessionProvider>
  );
}
