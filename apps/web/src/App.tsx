import React, { Suspense, useEffect, useMemo } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { SlotProvider, useSlotRegistry } from "@/lib/slots";
import { ENABLED_MODULES } from "@/modules/registry.generated";

import AuthLayout from "@/layouts/AuthLayout";
import LoginPage from "@/pages/auth/LoginPage";
import SignupPage from "@/pages/auth/SignupPage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import LogoutPage from "@/pages/auth/LogoutPage";
import NotFoundPage from "@/pages/NotFoundPage";
import {
  AdminOnlyGuard,
  AdminPortalGuard,
  RootRedirect,
  StudentPortalGuard,
} from "@/pages/auth/RouteGuards";

// Always-on core pages
import StudentDashboardPage from "@/pages/student/StudentDashboardPage";
import StudentProfilePage from "@/pages/student/StudentProfilePage";
import StudentSettingsPage from "@/pages/student/StudentSettingsPage";
import AdminOverviewPage from "@/pages/admin/AdminOverviewPage";
import AdminProfilePage from "@/pages/admin/AdminProfilePage";
import AdminSettingsPage from "@/pages/admin/AdminSettingsPage";
import AdminFeaturesPage from "@/pages/admin/AdminFeaturesPage";

function RouteFallback() {
  return (
    <div className="p-6 text-sm text-muted-foreground">Loading module…</div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppRoutes() {
  const { studentRoutes, adminRoutes } = useSlotRegistry();

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Auth Portal */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="/logout" element={<LogoutPage />} />

        {/* Student Portal */}
        <Route element={<StudentPortalGuard />}>
          <Route path="/dashboard" element={<StudentDashboardPage />} />
          {studentRoutes.map((route) => {
            const Component = route.component;
            return (
              <Route
                key={`student-${route.path}`}
                path={route.path}
                element={<Component />}
              />
            );
          })}
          <Route path="/profile" element={<StudentProfilePage />} />
          <Route path="/settings" element={<StudentSettingsPage />} />
        </Route>

        {/* Admin & Lecturer Portal */}
        <Route path="/admin" element={<AdminPortalGuard />}>
          <Route index element={<AdminOverviewPage />} />
          {adminRoutes.map((route) => {
            const Component = route.component;
            const element = route.adminOnly ? (
              <AdminOnlyGuard>
                <Component />
              </AdminOnlyGuard>
            ) : (
              <Component />
            );
            return (
              <Route
                key={`admin-${route.path}`}
                path={route.path}
                element={element}
              />
            );
          })}
          <Route
            path="features"
            element={
              <AdminOnlyGuard>
                <AdminFeaturesPage />
              </AdminOnlyGuard>
            }
          />
          <Route path="profile" element={<AdminProfilePage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

function RuntimeSlotShell({ children }: { children: React.ReactNode }) {
  const { enabledModules } = useAuth();
  const activeModules = useMemo(() => {
    const activeSet = new Set(enabledModules);
    return ENABLED_MODULES.filter((mod) => activeSet.has(mod.id));
  }, [enabledModules]);

  return <SlotProvider modules={activeModules}>{children}</SlotProvider>;
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="light">
      <AuthProvider>
        <RuntimeSlotShell>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </RuntimeSlotShell>
      </AuthProvider>
    </ThemeProvider>
  );
}
