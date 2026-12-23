import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { BookOpen } from "lucide-react";
import Link from "@/components/Link";
import AuthThemeToggle from "@/components/AuthThemeToggle";

export default function AuthLayout({ children }: { children?: ReactNode }) {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen w-full bg-background text-foreground grid lg:grid-cols-12">
      {/* Left Editorial Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between ledger-ruled border-r border-border">
        <div className="h-[72px] shrink-0 flex items-center justify-between gap-4 border-b border-border px-10 xl:px-12">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-lg font-medium tracking-tight text-foreground leading-none">
                AttendIQ
              </span>
              <span className="font-sans text-[11px] font-medium uppercase tracking-[0.03em] text-ink-muted mt-1 leading-none">
                Academic Attendance
              </span>
            </div>
          </Link>
        </div>

        <div className="my-auto px-10 xl:px-12 py-8 w-full space-y-6">
          <div className="space-y-2.5 max-w-md">
            <h1 className="font-display text-[1.75rem] xl:text-[2rem] font-normal tracking-[-0.025em] text-foreground leading-[1.12]">
              One clear record for your campus.
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Unified attendance and course records for students, staff, and
              administrators.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border px-10 xl:px-12 py-3.5 text-xs text-ink-muted">
          <span>© {year} AttendIQ</span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col min-h-screen bg-background">
        <header className="h-[72px] shrink-0 flex items-center justify-between lg:justify-end px-5 sm:px-10 lg:px-12 border-b border-border">
          <Link
            href="/"
            className="flex lg:hidden items-center gap-2.5 min-h-[44px]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base font-medium tracking-tight text-foreground leading-none">
                AttendIQ
              </span>
              <span className="font-sans text-[10px] font-medium uppercase tracking-[0.03em] text-ink-muted mt-0.5 leading-none">
                Academic Attendance
              </span>
            </div>
          </Link>

          <AuthThemeToggle />
        </header>

        <main className="flex-1 flex flex-col items-center justify-start lg:justify-center px-5 pt-8 pb-8 sm:px-10 sm:pt-12 lg:py-8">
          <div className="w-full max-w-[420px]">{children ?? <Outlet />}</div>
        </main>

        <footer className="border-t border-border px-5 py-3.5 sm:px-10 lg:px-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-ink-muted">
          <span>© {year} AttendIQ</span>
        </footer>
      </div>
    </div>
  );
}
