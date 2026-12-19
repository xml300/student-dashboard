import type { ReactNode } from "react";
import Link from "next/link";
import {
  AcademicCapIcon,
  ShieldCheckIcon,
  SignalIcon,
  ChartBarIcon,
} from "@heroicons/react/24/outline";
import AuthThemeToggle from "@/components/AuthThemeToggle";

const HIGHLIGHTS = [
  {
    icon: SignalIcon,
    title: "Verified Presence",
    description: "Authorized device & room-level attendance check-ins.",
  },
  {
    icon: ChartBarIcon,
    title: "Live Academic Telemetry",
    description: "Instant course attendance trends and exportable reports.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Role-Based Access",
    description: "Dedicated portals for students, lecturers, and administrators.",
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-background text-foreground grid lg:grid-cols-12">
      {/* Left Institutional Brand Panel (Desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between overflow-hidden bg-[#0B1221] text-slate-100 p-10 xl:p-12 border-r border-slate-800/80">
        {/* Subtle ambient gradients & architectural grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 15%, rgba(37, 99, 235, 0.45), transparent 45%), radial-gradient(circle at 85% 85%, rgba(13, 148, 136, 0.35), transparent 45%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-white/15">
            <AcademicCapIcon className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-base font-bold tracking-tight text-white leading-none">
              AttendIQ
            </span>
            <span className="text-xs font-medium text-slate-400 mt-1 leading-none">
              Academic Attendance Platform
            </span>
          </div>
        </div>

        {/* Editorial Value Prop & Highlights */}
        <div className="relative z-10 my-auto py-12 space-y-8 max-w-md">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/5 border border-white/10 px-3 py-1 text-xs font-medium text-blue-300">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
              Institutional Portal
            </div>
            <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
              Precision attendance for modern campuses.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300/90">
              Track lecture sessions, manage course enrollments, and verify
              classroom attendance with speed and clarity.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 backdrop-blur-sm"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400 ring-1 ring-blue-400/20">
                  <item.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white leading-snug">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-6">
          <span>© {new Date().getFullYear()} AttendIQ</span>
          <span className="font-mono text-[11px] text-slate-500">
            Secured Session Auth
          </span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-6 py-5 sm:px-10">
          <Link href="/" className="flex lg:hidden items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary-accent text-white flex items-center justify-center shadow-sm shadow-primary-accent/25">
              <AcademicCapIcon className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-sm font-bold tracking-tight text-foreground leading-none">
                AttendIQ
              </span>
              <span className="text-[11px] font-medium text-muted-foreground mt-0.5 leading-none">
                Academic Portal
              </span>
            </div>
          </Link>

          <div className="hidden lg:block" />

          <AuthThemeToggle />
        </header>

        {/* Centered Form Content */}
        <main className="flex-1 flex items-center justify-center px-6 pb-12 pt-4 sm:px-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
