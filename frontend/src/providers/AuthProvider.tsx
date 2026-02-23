"use client";

import Cookies from "js-cookie";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { AuthUser } from "@/types";

function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const token = Cookies.get("rl_token");
  const email = Cookies.get("rl_user");
  if (token && email) return { email, token };
  return null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser);

  const login = useCallback((email: string, token: string) => {
    Cookies.set("rl_token", token, { sameSite: "strict", expires: 1 });
    Cookies.set("rl_user", email, { sameSite: "strict", expires: 1 });
    setUser({ email, token });
  }, []);

  const logout = useCallback(() => {
    Cookies.remove("rl_token");
    Cookies.remove("rl_user");
    setUser(null);
    window.location.href = "/login";
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: !!user, login, logout }),
    [user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
