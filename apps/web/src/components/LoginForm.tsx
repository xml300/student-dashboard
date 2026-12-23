import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IdCard,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { UserRole } from "@attendiq/shared";
import Link from "@/components/Link";
import { useAuth } from "@/lib/auth";

interface LoginFieldErrors {
  identifier?: string;
  password?: string;
}

const FALLBACK_LOGIN_ERROR =
  "That matriculation number/username and password don't match.";

export default function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const nextErrors: LoginFieldErrors = {};
    if (!identifier.trim()) {
      nextErrors.identifier =
        "Please enter your matriculation number or username.";
    }
    if (!password) {
      nextErrors.password = "Please enter your password.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const user = await login(identifier.trim(), password);
      if (user.roleId === UserRole.ADMIN || user.roleId === UserRole.LECTURER) {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message.trim() : "";
      if (!rawMessage || rawMessage.toLowerCase() === "invalid credentials") {
        setError(FALLBACK_LOGIN_ERROR);
      } else {
        setError(rawMessage);
      }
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

      <div className="space-y-1.5">
        <label
          htmlFor="identifier"
          className="block text-sm font-medium text-foreground"
        >
          Matriculation Number or Username
        </label>
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          >
            <IdCard className="h-4 w-4" />
          </span>
          <input
            id="identifier"
            name="matricNo"
            type="text"
            autoComplete="username"
            required
            disabled={isLoading}
            placeholder="e.g. RUN/CMP/22/10790"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.identifier)}
            aria-describedby={
              fieldErrors.identifier ? "login-identifier-error" : undefined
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
            id="login-identifier-error"
            className="text-xs text-status-absent"
          >
            {fieldErrors.identifier}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-foreground"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline underline-offset-4 py-1 px-1 -mr-1 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Forgot password?
          </Link>
        </div>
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
            autoComplete="current-password"
            required
            disabled={isLoading}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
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
          <p id="login-password-error" className="text-xs text-status-absent">
            {fieldErrors.password}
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
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <span>Sign in</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
