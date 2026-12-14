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
  useRef,
  ReactNode,
} from "react";
import {
  ApiUser,
  ApiDatabase,
  ApiDeletedDatabase,
  apiMe,
  apiLogin,
  apiRegister,
  apiLogout,
  apiUploadDb,
  apiDeleteDb,
  setToken,
  clearToken,
  getToken,
} from "./api";
import {
  getDbBackupsForUser,
  updateDbBackupId,
  deleteDbBackup,
  isDbDeleted,
  syncDeletedDbsFromServer,
} from "./dbBackupStore";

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
  const restoringKeysRef = useRef<Set<string>>(new Set());
  const deletedIdsRef = useRef<Set<string>>(new Set());

  const restoreMissingDatabases = useCallback(
    async (
      userId: string,
      serverDatabases: ApiDatabase[],
      serverDeletedDatabases?: ApiDeletedDatabase[]
    ) => {
      await syncDeletedDbsFromServer(userId, serverDeletedDatabases ?? []);

      const backups = await getDbBackupsForUser(userId);
      if (backups.length === 0) return;

      for (const backup of backups) {
        if (restoringKeysRef.current.has(backup.key)) continue;

        if (
          deletedIdsRef.current.has(backup.dbId) ||
          isDbDeleted(userId, backup.dbId, backup.filename)
        ) {
          await deleteDbBackup(userId, backup.dbId, backup.filename);
          continue;
        }

        const intact = serverDatabases.find(
          (d) =>
            (d.id === backup.dbId || d.filename === backup.filename) &&
            d.exists !== false
        );
        if (intact) continue;

        restoringKeysRef.current.add(backup.key);
        try {
          const stale = serverDatabases.find(
            (d) => d.id === backup.dbId || d.filename === backup.filename
          );
          if (stale) {
            await apiDeleteDb(stale.filename, stale.id).catch(() => {});
          }

          const file = new File([backup.blob], backup.filename, {
            type: backup.mimeType || "application/octet-stream",
          });
          const restored = await apiUploadDb(file, backup.label, {
            autoRestore: true,
          });

          // Geri yükleme sürerken kullanıcı tarafından silindiyse hemen iptal et
          if (
            deletedIdsRef.current.has(backup.dbId) ||
            isDbDeleted(userId, backup.dbId, backup.filename)
          ) {
            await apiDeleteDb(restored.filename, restored.id).catch(() => {});
            await deleteDbBackup(userId, backup.dbId, backup.filename);
            continue;
          }

          await updateDbBackupId(userId, backup.filename, restored.id);

          setDatabases((prev) => {
            const filtered = stale
              ? prev.filter((d) => d.id !== stale.id)
              : prev;
            if (filtered.some((d) => d.id === restored.id)) return filtered;
            return [...filtered, restored];
          });
        } catch {
          // Sunucu kalıcı silme/alan reddi döndürdüyse yedeği temizle
          await deleteDbBackup(userId, backup.dbId, backup.filename);
        } finally {
          restoringKeysRef.current.delete(backup.key);
        }
      }
    },
    []
  );

  // Uygulama açılınca token varsa oturumu yenile
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiMe()
      .then(({ user, databases, deleted_databases }) => {
        setUser(user);
        setDatabases(databases);
        void restoreMissingDatabases(user.id, databases, deleted_databases);
      })
      .catch(() => {
        // Token süresi dolmuş/geçersiz — temizle
        clearToken();
      })
      .finally(() => setIsLoading(false));
  }, [restoreMissingDatabases]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { token, user } = await apiLogin(email, password);
      setToken(token);
      setUser(user);
      // DB listesini de al
      const me = await apiMe();
      setDatabases(me.databases);
      void restoreMissingDatabases(user.id, me.databases, me.deleted_databases);
    },
    [restoreMissingDatabases]
  );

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
    deletedIdsRef.current.clear();
  }, []);

  const refreshDatabases = useCallback(async () => {
    const me = await apiMe();
    setDatabases(me.databases);
    void restoreMissingDatabases(me.user.id, me.databases, me.deleted_databases);
  }, [restoreMissingDatabases]);

  const addDatabase = useCallback((db: ApiDatabase) => {
    deletedIdsRef.current.delete(db.id);
    setDatabases((prev) =>
      prev.some((d) => d.id === db.id) ? prev : [...prev, db]
    );
  }, []);

  const removeDatabase = useCallback((dbId: string) => {
    deletedIdsRef.current.add(dbId);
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
