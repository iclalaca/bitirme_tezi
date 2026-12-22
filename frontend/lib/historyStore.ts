// lib/historyStore.ts
// ──────────────────────────────────────────────────────────────────
// Kullanıcıya özel sorgu geçmişini tarayıcıda kalıcı olarak (IndexedDB)
// saklar; IndexedDB kullanılamıyorsa localStorage'a düşer.
// Sunucu yeniden başlatıldığında (örn. Vercel /tmp sıfırlanması)
// geçmiş kayıtları bu depodan yüklenir ve backend ile senkronize edilir.

import type { HistoryEntry } from "@/components/HistoryPanel";
import type { ApiHistoryEntry } from "@/lib/api";
import { loadHistory, saveHistory, clearHistory } from "@/lib/session";

const DB_NAME = "kobi_query_history";
const DB_VERSION = 1;
const STORE_NAME = "history";

interface StoredHistoryRecord {
  key: string; // `${userId}::${entry.id}`
  userId: string;
  entry: Omit<HistoryEntry, "timestamp"> & { timestamp: string };
}

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        store.createIndex("userId", "userId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function makeKey(userId: string, entryId: string): string {
  return `${userId}::${entryId}`;
}

function toTimestampMs(ts: Date | string | undefined): number {
  if (!ts) return 0;
  const d = typeof ts === "string" ? new Date(ts) : ts;
  const t = d.getTime();
  return Number.isNaN(t) ? 0 : t;
}

function serializeEntry(
  entry: HistoryEntry
): Omit<HistoryEntry, "timestamp"> & { timestamp: string } {
  const ms = toTimestampMs(entry.timestamp);
  return {
    ...entry,
    timestamp: ms > 0 ? new Date(ms).toISOString() : new Date().toISOString(),
  };
}

function deserializeEntry(
  raw: Omit<HistoryEntry, "timestamp"> & { timestamp: string }
): HistoryEntry {
  return {
    ...raw,
    timestamp: new Date(raw.timestamp),
  };
}

export function sortHistoryEntries(entries: HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort(
    (a, b) => toTimestampMs(b.timestamp) - toTimestampMs(a.timestamp)
  );
}

/**
 * Kullanıcının sorgu geçmişini IndexedDB'den yükler.
 * IndexedDB boşsa veya erişilemezse localStorage'daki yedeği okur.
 */
export async function loadHistoryFromStore(
  userId: string
): Promise<HistoryEntry[]> {
  try {
    const db = await openHistoryDb();
    const rows = await new Promise<StoredHistoryRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const req = idx.getAll(userId);
      req.onsuccess = () =>
        resolve((req.result as StoredHistoryRecord[]) ?? []);
      req.onerror = () =>
        reject(req.error ?? new Error("IndexedDB read failed"));
    });
    db.close();

    if (rows.length > 0) {
      return sortHistoryEntries(rows.map((r) => deserializeEntry(r.entry)));
    }

    // IndexedDB boşsa mevcut localStorage yedeğini kontrol et ve taşı
    const lsFallback = loadHistory(userId);
    if (lsFallback.length > 0) {
      await saveHistoryToStore(userId, lsFallback);
      return sortHistoryEntries(lsFallback);
    }
    return [];
  } catch {
    return sortHistoryEntries(loadHistory(userId));
  }
}

/**
 * Kullanıcının tüm sorgu geçmişini IndexedDB ve localStorage'a kaydeder.
 */
export async function saveHistoryToStore(
  userId: string,
  entries: HistoryEntry[]
): Promise<void> {
  const sorted = sortHistoryEntries(entries);
  saveHistory(userId, sorted);

  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const getKeysReq = idx.getAllKeys(userId);

      getKeysReq.onsuccess = () => {
        const existingKeys = (getKeysReq.result as IDBValidKey[]) ?? [];
        const nextKeys = new Set(sorted.map((e) => makeKey(userId, e.id)));

        for (const k of existingKeys) {
          if (!nextKeys.has(String(k))) {
            store.delete(k);
          }
        }
        for (const entry of sorted) {
          const record: StoredHistoryRecord = {
            key: makeKey(userId, entry.id),
            userId,
            entry: serializeEntry(entry),
          };
          store.put(record);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("IndexedDB write failed"));
    });
    db.close();
  } catch {
    // IndexedDB kısıtlıysa localStorage yedeği zaten yazıldı
  }
}

/**
 * Tek bir sorgu geçmişi kaydını IndexedDB'den siler.
 */
export async function deleteHistoryEntryFromStore(
  userId: string,
  entryId: string
): Promise<void> {
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(makeKey(userId, entryId));
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("IndexedDB delete failed"));
    });
    db.close();
  } catch {
    // Sessizce yoksay
  }
}

/**
 * Kullanıcının tüm sorgu geçmişini hem IndexedDB hem localStorage'dan temizler.
 * Yalnızca kullanıcı açıkça "Geçmişi Temizle" butonuna bastığında çağrılır.
 */
export async function clearHistoryFromStore(userId: string): Promise<void> {
  clearHistory(userId);
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const req = idx.getAllKeys(userId);
      req.onsuccess = () => {
        const keys = (req.result as IDBValidKey[]) ?? [];
        for (const k of keys) {
          store.delete(k);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("IndexedDB clear failed"));
    });
    db.close();
  } catch {
    // Sessizce yoksay
  }
}

/**
 * Yalnızca silinen veritabanına ait geçmiş kayıtlarını IndexedDB ve localStorage'dan temizler.
 */
export async function deleteHistoryForDatabaseFromStore(
  userId: string,
  dbId?: string | null,
  dbFilename?: string | null
): Promise<void> {
  const normFilename = dbFilename?.trim().toLowerCase();
  const matchesEntry = (entry: HistoryEntry): boolean => {
    const idMatch = Boolean(dbId && entry.databaseId === dbId);
    const nameMatch = Boolean(
      normFilename &&
        entry.databaseName &&
        entry.databaseName.trim().toLowerCase() === normFilename
    );
    return idMatch || nameMatch;
  };

  // localStorage'ı güncelle
  const lsEntries = loadHistory(userId);
  if (lsEntries.length > 0) {
    saveHistory(
      userId,
      lsEntries.filter((e) => !matchesEntry(e))
    );
  }

  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const req = idx.getAll(userId);
      req.onsuccess = () => {
        const rows = (req.result as StoredHistoryRecord[]) ?? [];
        for (const row of rows) {
          const entry = deserializeEntry(row.entry);
          if (matchesEntry(entry)) {
            store.delete(row.key);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("IndexedDB db-cascade delete failed"));
    });
    db.close();
  } catch {
    // Sessizce yoksay
  }
}

/**
 * Yerel geçmiş kaydı ile backend geçmiş kaydının aynı sorguyu temsil edip etmediğini kontrol eder.
 */
export function isSameHistoryEntry(
  local: HistoryEntry,
  remote: ApiHistoryEntry
): boolean {
  if (local.id === remote.id) return true;
  if (local.query !== remote.query) return false;

  const sameDb =
    local.databaseId === remote.db_id ||
    (Boolean(local.databaseName) &&
      Boolean(remote.db_filename) &&
      local.databaseName!.trim().toLowerCase() ===
        remote.db_filename.trim().toLowerCase());
  if (!sameDb) return false;

  const localMs = toTimestampMs(local.timestamp);
  const remoteMs = toTimestampMs(remote.created_at);
  if (localMs > 0 && remoteMs > 0 && Math.abs(localMs - remoteMs) <= 120_000) {
    return true;
  }

  return Boolean(
    local.result?.sql &&
      remote.sql &&
      local.result.sql.trim() === remote.sql.trim()
  );
}
