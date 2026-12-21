import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { MODULES } from "@/lib/features";

import AuthLayout from "@/features/auth/AuthLayout";
import LoginPage from "@/features/auth/LoginPage";
import SignupPage from "@/features/auth/SignupPage";
import {
  AdminOnlyGuard,
  AdminPortalGuard,
  RootRedirect,
  StudentPortalGuard,
} from "@/features/auth/RouteGuards";

// Core pages (always included)
import StudentDashboardPage from "@/features/student/StudentDashboardPage";
import StudentProfilePage from "@/features/student/StudentProfilePage";
import StudentSettingsPage from "@/features/student/StudentSettingsPage";
import AdminOverviewPage from "@/features/admin/AdminOverviewPage";
import AdminProfilePage from "@/features/admin/AdminProfilePage";
import AdminSettingsPage from "@/features/admin/AdminSettingsPage";

// Toggleable feature pages (lazy-loaded & tree-shaken when disabled at build time)
const StudentCoursesPage = lazy(
  () => import("@/features/student/StudentCoursesPage")
);
const StudentCourseDetailPage = lazy(
  () => import("@/features/student/StudentCourseDetailPage")
);
const StudentAttendancePage = lazy(
  () => import("@/features/student/StudentAttendancePage")
);
const StudentSchedulePage = lazy(
  () => import("@/features/student/StudentSchedulePage")
);
const StudentActivitiesPage = lazy(
  () => import("@/features/student/StudentActivitiesPage")
);
const StudentDevicePage = lazy(
  () => import("@/features/student/StudentDevicePage")
);

const AdminCoursesPage = lazy(
  () => import("@/features/admin/AdminCoursesPage")
);
const AdminCourseDetailPage = lazy(
  () => import("@/features/admin/AdminCourseDetailPage")
);
const AdminCourseAttendancePage = lazy(
  () => import("@/features/admin/AdminCourseAttendancePage")
);
const AdminDevicesPage = lazy(
  () => import("@/features/admin/AdminDevicesPage")
);
const AdminDeviceDetailPage = lazy(
  () => import("@/features/admin/AdminDeviceDetailPage")
);
const AdminReportsPage = lazy(
  () => import("@/features/admin/AdminReportsPage")
);
const AdminSchedulePage = lazy(
  () => import("@/features/admin/AdminSchedulePage")
);
const AdminActivitiesPage = lazy(
  () => import("@/features/admin/AdminActivitiesPage")
);
const AdminAuditLogsPage = lazy(
  () => import("@/features/admin/AdminAuditLogsPage")
);

function RouteFallback() {
  return (
    <div className="p-6 text-sm text-muted-foreground">Loading module…</div>
  );
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="light">
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<RootRedirect />} />

              {/* Auth Portal */}
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
              </Route>

              {/* Student Portal */}
              <Route element={<StudentPortalGuard />}>
                <Route path="/dashboard" element={<StudentDashboardPage />} />
                {MODULES.courses && (
                  <>
                    <Route path="/courses" element={<StudentCoursesPage />} />
                    <Route
                      path="/courses/:courseId"
                      element={<StudentCourseDetailPage />}
                    />
                  </>
                )}
                {MODULES.attendance && (
                  <Route
                    path="/attendance/:sessionId"
                    element={<StudentAttendancePage />}
                  />
                )}
                {MODULES.schedule && (
                  <Route path="/schedule" element={<StudentSchedulePage />} />
                )}
                {MODULES.activities && (
                  <Route
                    path="/activities"
                    element={<StudentActivitiesPage />}
                  />
                )}
                {MODULES.devices && (
                  <Route path="/device" element={<StudentDevicePage />} />
                )}
                <Route path="/profile" element={<StudentProfilePage />} />
                <Route path="/settings" element={<StudentSettingsPage />} />
              </Route>

              {/* Admin & Lecturer Portal */}
              <Route path="/admin" element={<AdminPortalGuard />}>
                <Route index element={<AdminOverviewPage />} />
                {MODULES.courses && (
                  <>
                    <Route path="courses" element={<AdminCoursesPage />} />
                    <Route
                      path="courses/:courseId"
                      element={<AdminCourseDetailPage />}
                    />
                    <Route
                      path="courses/:courseId/sessions"
                      element={<AdminCourseDetailPage />}
                    />
                    <Route
                      path="courses/:courseId/students"
                      element={<AdminCourseDetailPage />}
                    />
                    <Route
                      path="courses/:courseId/students/:studentId"
                      element={<AdminCourseDetailPage />}
                    />
                  </>
                )}
                {MODULES.attendance && (
                  <>
                    <Route
                      path="courses/:courseId/attendance"
                      element={<AdminCourseAttendancePage />}
                    />
                    <Route
                      path="courses/:courseId/sessions/:sessionId"
                      element={<AdminCourseAttendancePage />}
                    />
                  </>
                )}
                {MODULES.devices && (
                  <>
                    <Route path="devices" element={<AdminDevicesPage />} />
                    <Route
                      path="devices/:deviceId"
                      element={<AdminDeviceDetailPage />}
                    />
                  </>
                )}
                {MODULES.reports && (
                  <Route
                    path="attendance-reports"
                    element={<AdminReportsPage />}
                  />
                )}
                {MODULES.schedule && (
                  <Route path="schedule" element={<AdminSchedulePage />} />
                )}
                {MODULES.activities && (
                  <Route path="activities" element={<AdminActivitiesPage />} />
                )}
                {MODULES.auditLogs && (
                  <Route
                    path="audit-logs"
                    element={
                      <AdminOnlyGuard>
                        <AdminAuditLogsPage />
                      </AdminOnlyGuard>
                    }
                  />
                )}
                <Route path="profile" element={<AdminProfilePage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
