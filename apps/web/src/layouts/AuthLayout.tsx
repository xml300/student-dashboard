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
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between ledger-ruled border-r border-border p-10 xl:p-12">
        <div className="flex items-center justify-between gap-4 ledger-rule-double pb-5">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-lg font-medium tracking-tight text-foreground leading-none">
                AttendIQ
              </span>
              <span className="font-sans text-[11px] font-medium uppercase tracking-[0.03em] text-ink-muted mt-1 leading-none">
                Academic Portal
              </span>
            </div>
          </Link>

          <span className="font-mono-tabular text-[11px] text-ink-muted">
            Vol. {year} · Folio 01
          </span>
        </div>

        <div className="my-auto py-8 w-full space-y-6">
          <div className="space-y-2.5 max-w-xl">
            <h1 className="font-display text-4xl xl:text-[3rem] font-normal tracking-[-0.025em] text-foreground leading-[1.06]">
              One clear record for your campus.
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Unified academic portal for students, faculty, and campus
              administrators.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border pt-5 text-xs text-ink-muted">
          <span>© {year} AttendIQ</span>
          <span className="font-mono-tabular text-[11px]">
            Encrypted Session Auth
          </span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col min-h-screen bg-background">
        <header className="flex items-center justify-between px-5 py-4 sm:px-10 lg:px-12 lg:py-5 border-b border-border">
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
                Academic Portal
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-2 text-xs text-ink-muted">
            <span
              className="h-1.5 w-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            <span className="font-sans font-medium uppercase tracking-[0.03em]">
              Portal Access
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-xs text-ink-muted">
              Appearance
            </span>
            <AuthThemeToggle />
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center px-5 py-6 sm:px-10 lg:py-8">
          <div className="w-full max-w-[420px]">{children ?? <Outlet />}</div>
        </main>

        <footer className="border-t border-border px-5 py-3.5 sm:px-10 lg:px-12 flex items-center justify-between text-xs text-ink-muted">
          <span>Student, Staff &amp; Campus Admin</span>
          <span>Need access? Contact your registrar.</span>
        </footer>
      </div>
    </div>
  );
}
