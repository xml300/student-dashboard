"use client";

import { useState } from "react";
import { SessionProvider } from "next-auth/react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { AuthenticationCheck } from "./AuthenticationCheck";

const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <SessionProvider>
      <AuthenticationCheck />
      <div
        data-portal="student"
        className="flex min-h-dvh w-full overflow-x-hidden bg-bg text-foreground border-t-[3px] border-portal-top-rule"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary"
        >
          Skip to main content
        </a>

        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

        <div className="flex-1 flex flex-col min-w-0">
          <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 px-4 sm:px-6 lg:px-8 py-4 md:py-7 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10 focus:outline-none"
          >
            <div className="max-w-[1440px] mx-auto w-full min-w-0">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SessionProvider>
  );
};

export default DashboardLayout;
