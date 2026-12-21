import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { UserRole } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import DashboardLayout from "@/components/DashboardLayout";
import AdminShell from "@/components/admin/AdminShell";

function FullPageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
      Loading portal…
    </div>
  );
}

export function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roleId === UserRole.ADMIN || user.roleId === UserRole.LECTURER) {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

export function StudentPortalGuard() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roleId === UserRole.ADMIN || user.roleId === UserRole.LECTURER) {
    return <Navigate to="/admin" replace />;
  }
  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
}

export function AdminPortalGuard() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roleId !== UserRole.ADMIN && user.roleId !== UserRole.LECTURER) {
    return <Navigate to="/dashboard" replace />;
  }
  return (
    <AdminShell
      roleId={user.roleId}
      userName={user.name}
      userEmail={user.email}
    >
      <Outlet />
    </AdminShell>
  );
}

export function AdminOnlyGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.roleId !== UserRole.ADMIN) {
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}
