// lib/session.ts
// ──────────────────────────────────────────────────────────────────
// localStorage tabanlı yardımcı fonksiyonlar.
// Token, aktif DB seçimi ve kullanıcıya özel sorgu geçmişi burada yönetilir.
// userId = backend'den gelen gerçek user.id (token ile eşleşir).

import { HistoryEntry } from "@/components/HistoryPanel";
import { apiGetHistory, ApiHistoryEntry } from "@/lib/api";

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

export function clearDatabaseId(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEYS.dbId(userId));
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

function trimEntryForStorage(entry: HistoryEntry): HistoryEntry {
  if (!entry.result?.rows || entry.result.rows.length <= 100) return entry;
  return {
    ...entry,
    result: {
      ...entry.result,
      rows: entry.result.rows.slice(0, 100),
    },
  };
}

export function saveHistory(userId: string, entries: HistoryEntry[]) {
  if (typeof window === "undefined") return;
  // Sadece son 50 kaydı ve her kayıtta en fazla 100 satırı sakla (localStorage limitini aşmamak için)
  const toSave = entries.slice(0, 50).map(trimEntryForStorage);
  try {
    localStorage.setItem(KEYS.history(userId), JSON.stringify(toSave));
  } catch {
    // Kota aşılırsa daha az kayıtla tekrar dene
    try {
      localStorage.setItem(KEYS.history(userId), JSON.stringify(toSave.slice(0, 15)));
    } catch {
      // Sessizce geç
    }
  }
}

export function clearHistory(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEYS.history(userId));
}

/**
 * Backend /api/history ile eksiksiz senkronize eder.
 * Sayfa yenilendiğinde veya farklı bir tarayıcıdan şirket hesabıyla giriş yapıldığında
 * sorgu geçmişini sunucudan çeker, UI ve localStorage ile eşitler.
 */
export async function syncHistoryWithBackend(userId: string): Promise<HistoryEntry[]> {
  try {
    const entries = await apiGetHistory();
    const converted: HistoryEntry[] = entries.map((e: ApiHistoryEntry) => ({
      id: e.id,
      query: e.query,
      mockId: e.db_id,
      databaseId: e.db_id,
      databaseName: e.db_filename,
      result: {
        id: e.id,
        sql: e.sql ?? "",
        executionTimeMs: 0,
        summary: e.summary || e.query || "Geçmiş Sorgu",
        insight: e.summary ?? "",
        columns: [],
        rows: [],
        chartData: [],
        chartTitle: "",
        chartType: "bar" as const,
        xAxisKey: "",
        valueKey: "",
      },
      timestamp: new Date(e.created_at),
    }));
    saveHistory(userId, converted);
    return converted;
  } catch {
    return loadHistory(userId);
  }
}

// ── Kullanıcı çıkışı: o kullanıcıya ait TÜM localStorage anahtarları ──

export function purgeUserSession(userId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEYS.dbId(userId));
  localStorage.removeItem(KEYS.history(userId));
}
