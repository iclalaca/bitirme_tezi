// lib/session.ts
// ──────────────────────────────────────────────────────────────────
// localStorage tabanlı yardımcı fonksiyonlar.
// Token, aktif DB seçimi ve kullanıcıya özel sorgu geçmişi burada yönetilir.
// userId = backend'den gelen gerçek user.id (token ile eşleşir).

import { HistoryEntry } from "@/components/HistoryPanel";

const KEYS = {
  dbId:    (userId: string) => `btz_db_${userId}`,
  history: (userId: string) => `btz_history_${userId}`,
} as const;

// ── Aktif DB seçimi ───────────────────────────────────────────────

export function loadDatabaseId(userId: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(KEYS.dbId(userId)) ?? fallback;
}

export function saveDatabaseId(userId: string, dbId: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.dbId(userId), dbId);
}

// ── Kullanıcıya özel sorgu geçmişi ────────────────────────────────

/**
 * Geçmişi localStorage'dan okur.
 * timestamp alanı JSON'da string olarak saklanır, Date'e geri çevrilir.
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

// ── Kullanıcı çıkışı: o kullanıcıya ait TÜM localStorage anahtarları ──

export function purgeUserSession(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEYS.dbId(userId));
  localStorage.removeItem(KEYS.history(userId));
}
