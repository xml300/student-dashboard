import Link from "@/components/Link";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="font-display text-[1.75rem] font-normal tracking-[-0.025em] text-foreground leading-[1.15]">
          Sign in to AttendIQ
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Use your matriculation number or staff username.
        </p>
      </div>

      <div className="rounded-[8px] border border-border bg-surface p-5 sm:p-6">
        <LoginForm />
      </div>

      <div className="text-left space-y-2">
        <p className="text-sm text-muted-foreground">
          New to AttendIQ?{" "}
          <Link
            href="/signup"
            className="inline font-medium text-primary hover:underline underline-offset-4 py-1.5 px-1 -mx-1 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Create an account
          </Link>
        </p>
        <p className="text-xs text-ink-muted">
          Trouble signing in? Contact your department administrator.
        </p>
      </div>
    </div>
  );
}
