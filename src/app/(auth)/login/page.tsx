import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — AttendIQ",
  description: "Sign in to your AttendIQ academic portal account.",
};

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Welcome back
        </h2>
        <p className="text-sm text-muted-foreground">
          Sign in with your matriculation number or staff username to continue.
        </p>
      </div>

      <div className="admin-card p-6 sm:p-8 shadow-sm">
        <LoginForm />
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-semibold text-primary-accent hover:underline underline-offset-4 transition-colors"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
