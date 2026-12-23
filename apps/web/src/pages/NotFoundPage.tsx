import { ArrowLeft } from "lucide-react";
import { UserRole } from "@attendiq/shared";
import Link from "@/components/Link";
import { useAuth } from "@/hooks/useAuth";
import { FullPageLoader } from "@/pages/auth/RouteGuards";

export default function NotFoundPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullPageLoader />;
  }

  let backHref = "/login";
  let backLabel = "Back to sign in";

  if (user) {
    const isStaffOrAdmin =
      user.roleId === UserRole.ADMIN || user.roleId === UserRole.LECTURER;
    backHref = isStaffOrAdmin ? "/admin" : "/dashboard";
    backLabel = "Back to dashboard";
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
      <div className="ledger-surface p-6 sm:p-8 max-w-md w-full space-y-5">
        <div className="space-y-2">
          <span className="font-mono-tabular text-xs font-medium text-ink-muted">
            404
          </span>
          <h1 className="font-display text-[1.75rem] font-normal tracking-[-0.025em] text-foreground leading-[1.15]">
            Page not found
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            The page you requested doesn&apos;t exist or may have been moved.
          </p>
        </div>

        <Link
          href={backHref}
          className="btn-primary w-full sm:w-auto focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
      </div>
    </div>
  );
}
