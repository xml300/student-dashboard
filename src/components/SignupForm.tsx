"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  AcademicCapIcon,
  BriefcaseIcon,
  IdentificationIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationCircleIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/outline";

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
          className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-3 text-sm text-red-600 dark:text-red-400"
        >
          <ExclamationCircleIcon className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Role Selector */}
      <div className="space-y-2">
        <span className="block text-sm font-medium text-foreground">
          Account Type
        </span>
        <div
          className="grid grid-cols-2 gap-3"
          role="radiogroup"
          aria-label="Account Type"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isStudent}
            disabled={isLoading}
            onClick={() => setAccountType("student")}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
              isStudent
                ? "border-primary-accent bg-primary-accent/10 text-foreground ring-1 ring-primary-accent/30"
                : "border-border-color bg-surface-subtle/50 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isStudent
                  ? "bg-primary-accent text-white"
                  : "bg-card-background border border-border-color text-muted-foreground"
              }`}
            >
              <AcademicCapIcon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-tight">Student</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Course &amp; check-in
              </div>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={!isStudent}
            disabled={isLoading}
            onClick={() => setAccountType("staff")}
            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
              !isStudent
                ? "border-primary-accent bg-primary-accent/10 text-foreground ring-1 ring-primary-accent/30"
                : "border-border-color bg-surface-subtle/50 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                !isStudent
                  ? "bg-primary-accent text-white"
                  : "bg-card-background border border-border-color text-muted-foreground"
              }`}
            >
              <BriefcaseIcon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-tight">Staff</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Lecturer console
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
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            <IdentificationIcon className="h-4.5 w-4.5" />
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
            className="admin-input pl-10 py-2.5 disabled:opacity-60"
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
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            <LockClosedIcon className="h-4.5 w-4.5" />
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
            className="admin-input pl-10 pr-10 py-2.5 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            aria-label={showPassword ? "Hide password" : "Show password"}
            tabIndex={-1}
          >
            {showPassword ? (
              <EyeSlashIcon className="h-4.5 w-4.5" />
            ) : (
              <EyeIcon className="h-4.5 w-4.5" />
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
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            <LockClosedIcon className="h-4.5 w-4.5" />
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
            className="admin-input pl-10 py-2.5 disabled:opacity-60"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="btn-primary w-full py-2.5 inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <svg
              className="h-4 w-4 animate-spin"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create account</span>
            <ArrowRightIcon className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
