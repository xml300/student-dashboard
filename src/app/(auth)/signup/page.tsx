import type { Metadata } from "next";
import Link from "next/link";
import SignupForm from "@/components/SignupForm";

export const metadata: Metadata = {
  title: "Create Account — AttendIQ",
  description: "Register a new student or staff account on AttendIQ.",
};

export default function SignupPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5 ledger-rule-double pb-4">
        <p className="font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-primary">
          Portal Registration
        </p>
        <h2 className="font-display text-3xl sm:text-[2.15rem] font-normal tracking-[-0.025em] text-foreground leading-[1.1]">
          Create your account
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Choose your portal role and register to access courses, check-ins, and
          attendance reports.
        </p>
      </div>

      <div className="rounded-[8px] border border-border bg-surface p-5 sm:p-6">
        <SignupForm />
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center font-medium text-primary hover:underline underline-offset-4 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
