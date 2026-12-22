import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function LogoutPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    void logout().finally(() => {
      if (active) {
        navigate("/login", { replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [logout, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="ledger-surface p-6 text-center space-y-2 max-w-sm w-full">
        <h1 className="font-display text-lg font-medium text-foreground">
          Signing out…
        </h1>
        <p className="text-xs text-muted-foreground">
          Clearing your session and redirecting to login.
        </p>
      </div>
    </div>
  );
}
