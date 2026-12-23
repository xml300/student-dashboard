import Link from "@/components/Link";
import SignupForm from "@/components/SignupForm";

export default function SignupPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="font-display text-[1.75rem] font-normal tracking-[-0.025em] text-foreground leading-[1.15]">
          Create your account
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          Choose your role and enter your details to get started.
        </p>
      </div>

      <div className="rounded-[8px] border border-border bg-surface p-5 sm:p-6">
        <SignupForm />
      </div>

      <p className="text-left text-sm text-muted-foreground">
        Already registered?{" "}
        <Link
          href="/login"
          className="inline font-medium text-primary hover:underline underline-offset-4 py-1.5 px-1 -mx-1 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
