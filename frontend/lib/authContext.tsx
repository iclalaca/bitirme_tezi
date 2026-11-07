// lib/authContext.tsx
// ──────────────────────────────────────────────────────────────────
// Global auth state: kim giriş yapmış, hangi DB'ler var.
// Tüm sayfalar bu context üzerinden okur/yazar.
"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import {
  ApiUser,
  ApiDatabase,
  apiMe,
  apiLogin,
  apiRegister,
  apiLogout,
  setToken,
  clearToken,
  getToken,
} from "./api";

// ── Tipler ────────────────────────────────────────────────────────

interface AuthContextValue {
  user: ApiUser | null;
  databases: ApiDatabase[];
  isLoading: boolean;          // ilk yükleme / token kontrolü
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, company: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshDatabases: () => Promise<void>;
  addDatabase: (db: ApiDatabase) => void;
  removeDatabase: (dbId: string) => void;
}

// ── Context ───────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [databases, setDatabases] = useState<ApiDatabase[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Uygulama açılınca token varsa oturumu yenile
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiMe()
      .then(({ user, databases }) => {
        setUser(user);
        setDatabases(databases);
      })
      .catch(() => {
        // Token süresi dolmuş/geçersiz — temizle
        clearToken();
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user } = await apiLogin(email, password);
    setToken(token);
    setUser(user);
    // DB listesini de al
    const me = await apiMe();
    setDatabases(me.databases);
  }, []);

  const register = useCallback(
    async (email: string, password: string, company: string) => {
      const { token, user } = await apiRegister(email, password, company);
      setToken(token);
      setUser(user);
      setDatabases([]);
    },
    []
  );

  const logout = useCallback(async () => {
    await apiLogout().catch(() => {});
    clearToken();
    setUser(null);
    setDatabases([]);
  }, []);

  const refreshDatabases = useCallback(async () => {
    const me = await apiMe();
    setDatabases(me.databases);
  }, []);

  const addDatabase = useCallback((db: ApiDatabase) => {
    setDatabases((prev) => [...prev, db]);
  }, []);

  const removeDatabase = useCallback((dbId: string) => {
    setDatabases((prev) => prev.filter((d) => d.id !== dbId));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        databases,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshDatabases,
        addDatabase,
        removeDatabase,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalıdır.");
  return ctx;
}
