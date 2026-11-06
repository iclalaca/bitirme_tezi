// lib/session.ts
// ──────────────────────────────────────────────────────────────────
// localStorage tabanlı oturum yöneticisi.
// userId, activeDatabaseId ve kullanıcı bazlı geçmiş buradan yönetilir.

import { HistoryEntry } from "@/components/HistoryPanel";

const KEYS = {
  userId: "btz_active_user_id",
  dbId: (userId: string) => `btz_db_${userId}`,
  history: (userId: string) => `btz_history_${userId}`,
} as const;

// ── userId ────────────────────────────────────────────────────────

export function loadUserId(fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(KEYS.userId) ?? fallback;
}

export function saveUserId(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.userId, userId);
}

// ── activeDatabaseId ──────────────────────────────────────────────

export function loadDatabaseId(userId: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(KEYS.dbId(userId)) ?? fallback;
}

export function saveDatabaseId(userId: string, dbId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.dbId(userId), dbId);
}

// ── History ───────────────────────────────────────────────────────

/**
 * JSON'a dönüştürmeden önce Date nesnelerini ISO string'e çevirip geri okurken
 * Date'e parse ederiz (JSON.stringify Date'i otomatik string yapar; parse etmemiz lazım).
 */
export function loadHistory(userId: string): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEYS.history(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as (Omit<HistoryEntry, "timestamp"> & { timestamp: string })[];
    return parsed.map((e) => ({ ...e, timestamp: new Date(e.timestamp) }));
  } catch {
    return [];
  }
}

export function saveHistory(userId: string, entries: HistoryEntry[]) {
  if (typeof window === "undefined") return;
  // Sadece son 50 kaydı sakla (localStorage limitini aşmamak için)
  const toSave = entries.slice(0, 50);
  localStorage.setItem(KEYS.history(userId), JSON.stringify(toSave));
}

export function clearHistory(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEYS.history(userId));
}
