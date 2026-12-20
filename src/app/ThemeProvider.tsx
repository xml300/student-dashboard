"use client";

import * as React from "react";
import { useTheme as useNextTheme } from "next-themes";

/**
 * Compatibility shim delegating to the single root `next-themes` provider.
 * Avoids duplicate DOM mutations between nested shells and the root layout.
 */
export const useTheme = () => {
  const { resolvedTheme, setTheme, theme, themes, systemTheme } = useNextTheme();
  const activeTheme = resolvedTheme ?? theme ?? "light";

  const toggleTheme = React.useCallback(() => {
    setTheme(activeTheme === "dark" ? "light" : "dark");
  }, [activeTheme, setTheme]);

  return {
    theme: activeTheme,
    resolvedTheme,
    systemTheme,
    themes,
    setTheme,
    toggleTheme,
  };
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};
