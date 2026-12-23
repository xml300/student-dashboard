import { ArrowLeft } from "lucide-react";
import Link from "@/components/Link";

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="font-display text-[1.75rem] font-normal tracking-[-0.025em] text-foreground leading-[1.15]">
          Reset your password
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Password resets are handled by your department administrator.
        </p>
      </div>

      <div className="rounded-[8px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <p className="text-sm text-foreground leading-relaxed">
          Contact your department office with your matriculation number or staff
          username to request a password reset.
        </p>

        <Link
          href="/login"
          className="btn-secondary w-full focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      </div>
    </div>
  );
}
