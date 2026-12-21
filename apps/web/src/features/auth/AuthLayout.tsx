import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { BookOpen, Radio } from "lucide-react";
import Link from "@/components/Link";
import AuthThemeToggle from "@/components/AuthThemeToggle";
import {
  SessionStrip,
  StatusBadge,
  type SessionStripCell,
} from "@/components/CivicPrimitives";

interface SpecimenRow {
  code: string;
  title: string;
  ratio: string;
  pct: number;
  status: "present" | "late" | "verified";
  cells: SessionStripCell[];
}

const SPECIMEN_ROWS: SpecimenRow[] = [
  {
    code: "CSC 301",
    title: "Algorithms & Complexity",
    ratio: "11/12",
    pct: 92,
    status: "present",
    cells: [
      "present",
      "present",
      "present",
      "present",
      "late",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "upcoming",
    ].map((status, i) => ({
      id: `csc301-${i}`,
      status: status as SessionStripCell["status"],
      label: `Wk ${i + 1}`,
    })),
  },
  {
    code: "SEN 304",
    title: "Software Architecture",
    ratio: "9/10",
    pct: 90,
    status: "verified",
    cells: [
      "present",
      "present",
      "present",
      "absent",
      "present",
      "present",
      "present",
      "present",
      "present",
      "present",
      "upcoming",
      "upcoming",
    ].map((status, i) => ({
      id: `sen304-${i}`,
      status: status as SessionStripCell["status"],
      label: `Wk ${i + 1}`,
    })),
  },
  {
    code: "CSC 312",
    title: "Computer Networks",
    ratio: "7/10",
    pct: 70,
    status: "late",
    cells: [
      "present",
      "absent",
      "present",
      "late",
      "present",
      "absent",
      "present",
      "late",
      "present",
      "present",
      "upcoming",
      "upcoming",
    ].map((status, i) => ({
      id: `csc312-${i}`,
      status: status as SessionStripCell["status"],
      label: `Wk ${i + 1}`,
    })),
  },
  {
    code: "MAT 208",
    title: "Discrete Structures",
    ratio: "10/11",
    pct: 91,
    status: "present",
    cells: [
      "present",
      "present",
      "present",
      "present",
      "present",
      "absent",
      "present",
      "present",
      "present",
      "present",
      "present",
      "upcoming",
    ].map((status, i) => ({
      id: `mat208-${i}`,
      status: status as SessionStripCell["status"],
      label: `Wk ${i + 1}`,
    })),
  },
];

export default function AuthLayout({ children }: { children?: ReactNode }) {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen w-full bg-background text-foreground grid lg:grid-cols-12">
      {/* Left Editorial Attendance Register Specimen Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between ledger-ruled border-r border-border p-10 xl:p-12">
        {/* Top Masthead */}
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
                Academic Register
              </span>
            </div>
          </Link>

          <span className="font-mono-tabular text-[11px] text-ink-muted">
            Vol. {year} · Folio 01
          </span>
        </div>

        {/* Center Statement + Bespoke Register Specimen */}
        <div className="my-auto py-8 w-full space-y-6">
          <div className="space-y-2.5 max-w-xl">
            <h1 className="font-display text-4xl xl:text-[3rem] font-normal tracking-[-0.025em] text-foreground leading-[1.06]">
              A clear record for every lecture.
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              Verified room check-ins for students, live roll management for
              lecturers, and campus-wide compliance oversight in one ledger.
            </p>
          </div>

          {/* Attendance Register Specimen Sheet */}
          <figure
            aria-label="Sample attendance register ledger"
            className="w-full rounded-[8px] border border-border-strong bg-surface overflow-hidden"
          >
            {/* Specimen Top Band */}
            <div className="flex items-end justify-between gap-4 px-5 py-4 bg-surface-muted border-b border-border">
              <div className="space-y-1">
                <p className="font-sans text-[11px] font-medium uppercase tracking-[0.03em] text-ink-muted">
                  Minimum Attendance Mandate
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-[2.75rem] xl:text-[3.25rem] font-medium leading-none tracking-[-0.03em] text-foreground tabular-nums">
                    75%
                  </span>
                  <span className="text-xs text-ink-muted">
                    exam eligibility threshold
                  </span>
                </div>
              </div>

              <div className="hidden xl:flex flex-col items-end gap-1.5 pb-1">
                <StatusBadge status="verified" label="BLE Verified" size="sm" />
                <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-ink-muted">
                  <Radio className="h-3 w-3 text-status-verified" aria-hidden="true" />
                  Hall Beacon · −61 dBm
                </span>
              </div>
            </div>

            {/* Specimen Column Header */}
            <div className="grid grid-cols-12 items-center gap-2 px-5 py-2 border-b border-border text-[10px] font-medium uppercase tracking-[0.04em] text-ink-muted bg-surface">
              <span className="col-span-5">Module</span>
              <span className="col-span-4">Session Strip</span>
              <span className="col-span-3 text-right">Standing</span>
            </div>

            {/* Specimen Rows */}
            <ul className="divide-y divide-border">
              {SPECIMEN_ROWS.map((row) => (
                <li
                  key={row.code}
                  className="grid grid-cols-12 items-center gap-2 px-5 py-3"
                >
                  <div className="col-span-5 min-w-0">
                    <span className="font-mono-tabular text-[11px] font-medium text-primary block leading-tight">
                      {row.code}
                    </span>
                    <span className="text-xs text-foreground truncate block leading-tight mt-0.5">
                      {row.title}
                    </span>
                  </div>

                  <div className="col-span-4">
                    <SessionStrip cells={row.cells} maxCells={12} />
                  </div>

                  <div className="col-span-3 flex flex-col items-end gap-0.5">
                    <span
                      className={`font-mono-tabular text-xs font-medium leading-none ${
                        row.pct >= 75 ? "text-status-present" : "text-status-late"
                      }`}
                    >
                      {row.pct}%
                    </span>
                    <span className="font-mono-tabular text-[10px] text-ink-muted leading-none">
                      {row.ratio}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Specimen Legend Footer */}
            <div className="flex items-center justify-between gap-3 px-5 py-2.5 border-t border-border bg-surface-muted/60 text-[11px] text-ink-muted">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-status-present" aria-hidden="true" />
                  Present
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-status-late" aria-hidden="true" />
                  Late
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-status-absent" aria-hidden="true" />
                  Absent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-surface border border-border-strong" aria-hidden="true" />
                  Upcoming
                </span>
              </div>
              <span className="font-mono-tabular text-[10px]">
                Sample Folio
              </span>
            </div>
          </figure>
        </div>

        {/* Footer Rule — single authoritative auth caption */}
        <div className="flex items-center justify-between gap-4 border-t border-border pt-5 text-xs text-ink-muted">
          <span>© {year} AttendIQ</span>
          <span className="font-mono-tabular text-[11px]">
            Encrypted Session Auth
          </span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col min-h-screen bg-background">
        {/* Top Bar */}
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
                Academic Register
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-2 text-xs text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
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

        {/* Centered Form Content with tighter vertical rhythm */}
        <main className="flex-1 flex flex-col items-center justify-center px-5 py-6 sm:px-10 lg:py-8">
          <div className="w-full max-w-[420px]">{children ?? <Outlet />}</div>
        </main>

        {/* Footer without duplicating "SESSION AUTH" */}
        <footer className="border-t border-border px-5 py-3.5 sm:px-10 lg:px-12 flex items-center justify-between text-xs text-ink-muted">
          <span>Student, Staff &amp; Campus Admin</span>
          <span>Need access? Contact your registrar.</span>
        </footer>
      </div>
    </div>
  );
}
