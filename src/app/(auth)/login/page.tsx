import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — AttendIQ",
  description: "Sign in to your AttendIQ academic attendance portal.",
};

export default function LoginPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5 ledger-rule-double pb-4">
        <p className="font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-primary">
          Portal Sign In
        </p>
        <h2 className="font-display text-3xl sm:text-[2.15rem] font-normal tracking-[-0.025em] text-foreground leading-[1.1]">
          Welcome back
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Enter your matriculation number or staff username to open your
          attendance ledger.
        </p>
      </div>

      <div className="rounded-[8px] border border-border bg-surface p-5 sm:p-6">
        <LoginForm />
      </div>

      <div className="text-center space-y-1">
        <p className="text-sm text-muted-foreground">
          New to AttendIQ?{" "}
          <Link
            href="/signup"
            className="inline-flex min-h-[44px] items-center font-medium text-primary hover:underline underline-offset-4 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
          >
            Create an account
          </Link>
        </p>
        <p className="text-xs text-ink-muted">
          Locked out or missing your matriculation number? Contact your
          department administrator.
        </p>
      </div>
    </div>
  );
}
