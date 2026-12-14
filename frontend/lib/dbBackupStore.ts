// lib/dbBackupStore.ts
// ──────────────────────────────────────────────────────────────────
// Yüklenen .db / .csv / .xlsx dosyalarını tarayıcıda (IndexedDB)
// yedekler. Sunucu yeniden başlatıldığında (örn. Vercel /tmp sıfırlanması)
// eksik kalan kullanıcı veritabanları bu depodan sessizce geri yüklenir.

const DB_NAME = "kobi_db_backups";
const DB_VERSION = 1;
const STORE_NAME = "backups";

export interface StoredDbBackup {
  key: string; // `${userId}::${filename}`
  userId: string;
  dbId: string;
  filename: string;
  label: string;
  mimeType: string;
  blob: Blob;
  uploadedAt: string;
  isSqlite?: boolean;
}

function openBackupDb(): Promise<IDBDatabase> {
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

function makeKey(userId: string, filename: string): string {
  return `${userId}::${filename}`;
}

export async function saveDbBackup(
  input: Omit<StoredDbBackup, "key">
): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const record: StoredDbBackup = {
        ...input,
        key: makeKey(input.userId, input.filename),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
    });
    db.close();
  } catch {
    // Tarayıcı depolaması kısıtlıysa sessizce yoksay
  }
}

export async function getDbBackupsForUser(
  userId: string
): Promise<StoredDbBackup[]> {
  try {
    const db = await openBackupDb();
    const rows = await new Promise<StoredDbBackup[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const req = idx.getAll(userId);
      req.onsuccess = () => resolve((req.result as StoredDbBackup[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB read failed"));
    });
    db.close();
    return rows;
  } catch {
    return [];
  }
}

export async function updateDbBackupId(
  userId: string,
  filename: string,
  newDbId: string
): Promise<void> {
  try {
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const key = makeKey(userId, filename);
      const getReq = store.get(key);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredDbBackup | undefined;
        if (existing) {
          store.put({ ...existing, dbId: newDbId });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB update failed"));
    });
    db.close();
  } catch {
    // Sessizce yoksay
  }
}

export async function deleteDbBackup(
  userId: string,
  dbId: string,
  filename?: string
): Promise<void> {
  try {
    const normFilename = filename?.trim().toLowerCase();
    const db = await openBackupDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("userId");
      const req = idx.getAll(userId);
      req.onsuccess = () => {
        const rows = (req.result as StoredDbBackup[]) ?? [];
        for (const row of rows) {
          const rowFilename = row.filename?.trim().toLowerCase();
          if (
            (dbId && row.dbId === dbId) ||
            (normFilename && rowFilename === normFilename)
          ) {
            store.delete(row.key);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB delete failed"));
    });
    db.close();
  } catch {
    // Sessizce yoksay
  }
}

// ── Kalıcı Silinen Veritabanları Listesi (localStorage) ──────────

interface DeletedDbEntry {
  id?: string | null;
  filename?: string | null;
}

function deletedListKey(userId: string): string {
  return `btz_deleted_dbs_${userId}`;
}

function readDeletedList(userId: string): DeletedDbEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(deletedListKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeDeletedList(userId: string, entries: DeletedDbEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(deletedListKey(userId), JSON.stringify(entries));
  } catch {
    // Sessizce yoksay
  }
}

export function isDbDeleted(
  userId: string,
  dbId?: string | null,
  filename?: string | null
): boolean {
  const list = readDeletedList(userId);
  const normFilename = filename?.trim().toLowerCase();
  return list.some((entry) => {
    const idMatch = Boolean(dbId && entry.id && entry.id === dbId);
    const nameMatch = Boolean(
      normFilename &&
        entry.filename &&
        entry.filename.trim().toLowerCase() === normFilename
    );
    return idMatch || nameMatch;
  });
}

export async function markDbDeleted(
  userId: string,
  dbId?: string | null,
  filename?: string | null
): Promise<void> {
  const list = readDeletedList(userId);
  const normFilename = filename?.trim().toLowerCase() ?? "";
  const exists = list.some(
    (e) =>
      (e.id ?? "") === (dbId ?? "") &&
      (e.filename ?? "").trim().toLowerCase() === normFilename
  );
  if (!exists && (dbId || filename)) {
    list.push({ id: dbId ?? null, filename: filename ?? null });
    writeDeletedList(userId, list);
  }
  await deleteDbBackup(userId, dbId ?? "", filename ?? undefined);
}

export function unmarkDbDeleted(
  userId: string,
  filename?: string | null
): void {
  const normFilename = filename?.trim().toLowerCase();
  if (!normFilename) return;
  const list = readDeletedList(userId);
  const filtered = list.filter(
    (e) => (e.filename ?? "").trim().toLowerCase() !== normFilename
  );
  if (filtered.length !== list.length) {
    writeDeletedList(userId, filtered);
  }
}

export async function syncDeletedDbsFromServer(
  userId: string,
  serverDeleted: DeletedDbEntry[]
): Promise<void> {
  if (!serverDeleted || serverDeleted.length === 0) return;
  for (const item of serverDeleted) {
    await markDbDeleted(userId, item.id, item.filename);
  }
}
