"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  Briefcase,
  IdCard,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";

type AccountType = "student" | "staff";

export default function SignupForm() {
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const isStudent = accountType === "student";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        username: identifier.trim(),
        password,
        accountType,
        action: "signup",
      });

      if (result?.error) {
        setError(
          result.error === "CredentialsSignin"
            ? "Could not create account. That identifier may already be registered."
            : result.error
        );
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Unable to create account right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[6px] border border-status-absent/25 bg-status-absent-soft px-3.5 py-3 text-sm text-status-absent"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Role Selector */}
      <div className="space-y-2">
        <span className="block text-sm font-medium text-foreground">
          Portal Role
        </span>
        <div
          className="grid grid-cols-2 gap-2.5"
          role="radiogroup"
          aria-label="Portal Role"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isStudent}
            disabled={isLoading}
            onClick={() => setAccountType("student")}
            className={`flex min-h-[56px] items-center gap-3 rounded-[6px] border p-3 text-left ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
              isStudent
                ? "border-primary bg-primary-soft text-foreground"
                : "border-border bg-surface-muted/50 text-muted-foreground hover:bg-surface-muted hover:text-foreground hover:border-border-strong"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border ${
                isStudent
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-surface border-border text-muted-foreground"
              }`}
              aria-hidden="true"
            >
              <GraduationCap className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium leading-tight">Student</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Courses &amp; check-in
              </div>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={!isStudent}
            disabled={isLoading}
            onClick={() => setAccountType("staff")}
            className={`flex min-h-[56px] items-center gap-3 rounded-[6px] border p-3 text-left ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
              !isStudent
                ? "border-secondary bg-secondary-soft text-foreground"
                : "border-border bg-surface-muted/50 text-muted-foreground hover:bg-surface-muted hover:text-foreground hover:border-border-strong"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border ${
                !isStudent
                  ? "bg-secondary text-secondary-foreground border-transparent"
                  : "bg-surface border-border text-muted-foreground"
              }`}
              aria-hidden="true"
            >
              <Briefcase className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium leading-tight">Staff</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Lecturer portal
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Identifier */}
      <div className="space-y-1.5">
        <label
          htmlFor="matricNo"
          className="block text-sm font-medium text-foreground"
        >
          {isStudent ? "Matriculation Number" : "Staff Username"}
        </label>
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          >
            <IdCard className="h-4 w-4" />
          </span>
          <input
            id="matricNo"
            name="matricNo"
            type="text"
            autoComplete="username"
            required
            disabled={isLoading}
            placeholder={
              isStudent ? "e.g. RUN/CMP/22/10790" : "e.g. dr.adebayo"
            }
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="admin-input pl-10 font-sans placeholder:font-sans text-sm disabled:opacity-60"
          />
        </div>
      </div>

      {/* Password */}
      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-medium text-foreground"
        >
          Password
        </label>
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          >
            <Lock className="h-4 w-4" />
          </span>
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={6}
            disabled={isLoading}
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="admin-input pl-10 pr-12 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Confirm Password */}
      <div className="space-y-1.5">
        <label
          htmlFor="confirmPassword"
          className="block text-sm font-medium text-foreground"
        >
          Confirm Password
        </label>
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          >
            <Lock className="h-4 w-4" />
          </span>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={6}
            disabled={isLoading}
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="admin-input pl-10 disabled:opacity-60"
          />
        </div>
      </div>

      <button type="submit" disabled={isLoading} className="btn-primary w-full">
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create account</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
