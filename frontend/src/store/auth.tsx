import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  apiRequest,
  performRefresh,
  registerUnauthorizedHandler,
  setAccessToken,
} from "../services/api";
import type { AuthUser, CollegeEntity } from "../types/api";

interface AuthContextValue {
  user: AuthUser | null;
  college: CollegeEntity | null;
  isLoading: boolean;
  dark: boolean;
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [college, setCollege] = useState<CollegeEntity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem("placementos-theme");
    return saved ? saved === "dark" : true;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("placementos-theme", dark ? "dark" : "light");
  }, [dark]);

  const toggleTheme = useCallback(() => {
    setDark((prev) => !prev);
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest<{
        user: AuthUser;
        college: CollegeEntity | null;
      }>("/auth/me");
      setUser(data.user);
      setCollege(data.college);
    } catch {
      setUser(null);
      setCollege(null);
      setAccessToken(null);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      setCollege(null);
      setAccessToken(null);
    });

    (async () => {
      try {
        const token = await performRefresh();
        if (token) {
          await refreshProfile();
        }
      } catch {
        setUser(null);
        setCollege(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [refreshProfile]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<{ accessToken: string; user: AuthUser }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
          skipAuthRefresh: true,
        }
      );
      setAccessToken(data.accessToken);
      setUser(data.user);
      await refreshProfile();
    },
    [refreshProfile]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>("/auth/logout", {
        method: "POST",
        skipAuthRefresh: true,
      });
    } finally {
      setAccessToken(null);
      setUser(null);
      setCollege(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      college,
      isLoading,
      dark,
      toggleTheme,
      login,
      logout,
      refreshProfile,
    }),
    [user, college, isLoading, dark, toggleTheme, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
