// lib/api.ts
// ──────────────────────────────────────────────────────────────────
// FastAPI backend ile iletişim katmanı.
// Modül 2 entegrasyonunda bu endpoint'ler gerçek verileri döndürecek.

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? ""
    : "http://localhost:8000");

// ── Tipler ────────────────────────────────────────────────────────

export interface ApiUser {
  id: string;
  email: string;
  company: string;
}

export interface ApiQuickSuggestion {
  id: string;
  category: string;
  icon: string;
  label: string;
  description: string;
  color: "blue" | "amber" | "emerald" | "violet" | "rose";
  sql?: string;
}

export interface ApiDatabase {
  id: string;
  filename: string;
  label: string;
  uploaded_at: string;
  exists?: boolean;
  is_sme_domain?: boolean;
  domain_warning?: string | null;
  quick_suggestions?: ApiQuickSuggestion[];
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface ApiDeletedDatabase {
  id?: string | null;
  filename?: string | null;
  deleted_at?: string;
}

export interface MeResponse {
  user: ApiUser;
  databases: ApiDatabase[];
  deleted_databases?: ApiDeletedDatabase[];
}

// ── Token yönetimi ────────────────────────────────────────────────

const TOKEN_KEY = "btz_auth_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

// ── Ortak fetch wrapper ───────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  // JSON body ise Content-Type ekle (FormData ise ekleme — browser ayarlar)
  if (options.body && typeof options.body === "string") {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Sunucu hatası" }));
    throw new Error(err.detail ?? "Bilinmeyen hata");
  }
  return res.json() as Promise<T>;
}

// ── Auth API'leri ─────────────────────────────────────────────────

export async function apiRegister(
  email: string,
  password: string,
  company: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, company }),
  });
}

export async function apiLogin(
  email: string,
  password: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function apiLogout(): Promise<void> {
  await apiFetch<void>("/api/auth/logout", { method: "POST" });
  clearToken();
}

export async function apiMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>("/api/auth/me");
}

// ── DB API'leri ───────────────────────────────────────────────────

export async function apiUploadDb(
  file: File,
  label: string,
  options?: { autoRestore?: boolean; displayFilename?: string }
): Promise<ApiDatabase> {
  const form = new FormData();
  form.append("file", file);
  form.append("label", label || file.name.replace(/\.(db|sqlite|sql|xlsx|xls|csv)$/i, ""));
  if (options?.autoRestore) {
    form.append("auto_restore", "true");
  }
  if (options?.displayFilename) {
    form.append("display_filename", options.displayFilename);
  }
  return apiFetch<ApiDatabase>("/api/db/upload", {
    method: "POST",
    body: form,
  });
}

export async function apiDownloadDbBlob(dbId: string): Promise<Blob> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/api/db/${encodeURIComponent(dbId)}/download`, {
    headers,
  });
  if (!res.ok) {
    throw new Error("Veritabanı dosyası indirilemedi.");
  }
  return res.blob();
}

export async function apiListDbs(): Promise<ApiDatabase[]> {
  return apiFetch<ApiDatabase[]>("/api/db/list");
}

export async function apiDeleteDb(filename: string, dbId?: string): Promise<void> {
  const params = new URLSearchParams({ filename });
  if (dbId) params.set("db_id", dbId);
  return apiFetch<void>(`/api/databases?${params.toString()}`, { method: "DELETE" });
}

// ── Query API ─────────────────────────────────────────────────────

export interface ApiQueryResponse {
  history_id?: string;
  sql: string;
  /** Sütun adları — backend ["col1","col2"] formatında döndürür */
  columns: string[];
  /** Satırlar — backend [[val1,val2],...] formatında döndürür */
  rows: (string | number | null)[][];
  row_count: number;
  execution_ms: number;
  retries: number;
  schema: unknown[];
  natural_summary: string;
}

export async function apiQuery(
  query: string,
  db_id: string,
  quick_suggestion_id?: string
): Promise<ApiQueryResponse> {
  return apiFetch<ApiQueryResponse>("/api/query", {
    method: "POST",
    body: JSON.stringify({
      query,
      db_id,
      ...(quick_suggestion_id ? { quick_suggestion_id } : {}),
    }),
  });
}

// ── History API ───────────────────────────────────────────────────

export interface ApiHistoryEntry {
  id: string;
  query: string;
  db_id: string;
  db_filename: string;
  sql: string;
  summary: string;
  row_count: number;
  created_at: string;
}

export async function apiGetHistory(): Promise<ApiHistoryEntry[]> {
  const res = await apiFetch<ApiHistoryEntry[] | { history: ApiHistoryEntry[] }>("/api/history");
  if (Array.isArray(res)) return res;
  if (res && Array.isArray((res as { history: ApiHistoryEntry[] }).history)) {
    return (res as { history: ApiHistoryEntry[] }).history;
  }
  return [];
}

export interface ApiHistoryPostBody {
  id?: string;
  query: string;
  db_id: string;
  db_filename: string;
  sql?: string;
  summary?: string;
  row_count?: number;
  created_at?: string;
}

export async function apiPostHistory(
  entry: ApiHistoryPostBody
): Promise<ApiHistoryEntry> {
  return apiFetch<ApiHistoryEntry>("/api/history", {
    method: "POST",
    body: JSON.stringify(entry),
  });
}

export async function apiClearHistory(): Promise<void> {
  return apiFetch<void>("/api/history", { method: "DELETE" });
}

export async function apiDeleteHistoryEntry(entryId: string): Promise<void> {
  return apiFetch<void>(`/api/history/${encodeURIComponent(entryId)}`, {
    method: "DELETE",
  });
}
