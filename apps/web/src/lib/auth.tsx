import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AppModuleKey, SessionUser } from "@attendiq/shared";
import { api } from "./api";

interface AuthResponse {
  user: SessionUser;
  enabledModules?: AppModuleKey[];
}

interface AuthContextValue {
  user: SessionUser | null;
  enabledModules: AppModuleKey[];
  setEnabledModules: (modules: AppModuleKey[]) => void;
  loading: boolean;
  login: (username: string, password: string) => Promise<SessionUser>;
  signup: (
    username: string,
    password: string,
    accountType: "student" | "staff"
  ) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<SessionUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [enabledModules, setEnabledModules] = useState<AppModuleKey[]>([]);
  const [loading, setLoading] = useState(true);
  const inFlightRefreshRef = useRef<Promise<SessionUser | null> | null>(null);

  const refreshUser = useCallback(async (): Promise<SessionUser | null> => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const promise = (async () => {
      try {
        const res = await api.get<AuthResponse>("auth/me");
        setUser(res.user);
        setEnabledModules(res.enabledModules ?? []);
        return res.user;
      } catch {
        setUser(null);
        setEnabledModules([]);
        return null;
      } finally {
        setLoading(false);
        inFlightRefreshRef.current = null;
      }
    })();

    inFlightRefreshRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.post<AuthResponse>("auth/login", {
      username,
      password,
    });
    setUser(res.user);
    setEnabledModules(res.enabledModules ?? []);
    return res.user;
  }, []);

  const signup = useCallback(
    async (
      username: string,
      password: string,
      accountType: "student" | "staff"
    ) => {
      const res = await api.post<AuthResponse>("auth/signup", {
        username,
        password,
        accountType,
      });
      setUser(res.user);
      setEnabledModules(res.enabledModules ?? []);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post("auth/logout");
    } finally {
      setUser(null);
      setEnabledModules([]);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      enabledModules,
      setEnabledModules,
      loading,
      login,
      signup,
      logout,
      refreshUser,
    }),
    [user, enabledModules, loading, login, signup, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
