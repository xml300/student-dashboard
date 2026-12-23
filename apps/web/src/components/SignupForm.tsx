import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { UserRole } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";

type AccountType = "student" | "staff";

interface SignupFieldErrors {
  identifier?: string;
  password?: string;
  confirmPassword?: string;
}

export default function SignupForm() {
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const navigate = useNavigate();
  const { signup } = useAuth();

  const isStudent = accountType === "student";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const nextErrors: SignupFieldErrors = {};
    if (!identifier.trim()) {
      nextErrors.identifier = isStudent
        ? "Please enter your matriculation number."
        : "Please enter your staff username.";
    }
    if (!password) {
      nextErrors.password = "Please enter a password.";
    } else if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters long.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const user = await signup(identifier.trim(), password, accountType);
      if (user.roleId === UserRole.ADMIN || user.roleId === UserRole.LECTURER) {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create account. That identifier may already be registered."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
        <span className="block text-sm font-medium text-foreground">Role</span>
        <div
          className="grid grid-cols-2 gap-2.5"
          role="radiogroup"
          aria-label="Role"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isStudent}
            disabled={isLoading}
            onClick={() => {
              setAccountType("student");
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
              }
            }}
            className={`flex min-h-[56px] h-full items-center gap-3 rounded-[6px] border p-3 text-left ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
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
              <div className="text-[11px] text-muted-foreground leading-snug">
                Attendance &amp; courses
              </div>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={!isStudent}
            disabled={isLoading}
            onClick={() => {
              setAccountType("staff");
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
              }
            }}
            className={`flex min-h-[56px] h-full items-center gap-3 rounded-[6px] border p-3 text-left ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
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
              <div className="text-[11px] text-muted-foreground leading-snug">
                Lecturers &amp; staff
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
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.identifier)}
            aria-describedby={
              fieldErrors.identifier ? "signup-identifier-error" : undefined
            }
            className={`admin-input pl-10 font-sans placeholder:font-sans text-sm disabled:opacity-60 ${
              fieldErrors.identifier
                ? "border-status-absent focus:border-status-absent"
                : ""
            }`}
          />
        </div>
        {fieldErrors.identifier && (
          <p
            id="signup-identifier-error"
            className="text-xs text-status-absent"
          >
            {fieldErrors.identifier}
          </p>
        )}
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
            onChange={(e) => {
              const nextPassword = e.target.value;
              setPassword(nextPassword);
              if (fieldErrors.password || fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({
                  ...prev,
                  password: undefined,
                  confirmPassword:
                    prev.confirmPassword && nextPassword === confirmPassword
                      ? undefined
                      : prev.confirmPassword,
                }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "signup-password-error" : undefined
            }
            className={`admin-input pl-10 pr-12 disabled:opacity-60 ${
              fieldErrors.password
                ? "border-status-absent focus:border-status-absent"
                : ""
            }`}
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
        {fieldErrors.password && (
          <p id="signup-password-error" className="text-xs text-status-absent">
            {fieldErrors.password}
          </p>
        )}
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
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={6}
            disabled={isLoading}
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword
                ? "signup-confirm-password-error"
                : undefined
            }
            className={`admin-input pl-10 pr-12 disabled:opacity-60 ${
              fieldErrors.confirmPassword
                ? "border-status-absent focus:border-status-absent"
                : ""
            }`}
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
          >
            {showConfirmPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.confirmPassword && (
          <p
            id="signup-confirm-password-error"
            className="text-xs text-status-absent"
          >
            {fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="btn-primary w-full focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-primary"
      >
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
