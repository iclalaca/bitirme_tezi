// lib/api.ts
// ──────────────────────────────────────────────────────────────────
// FastAPI backend ile iletişim katmanı.
// Modül 2 entegrasyonunda bu endpoint'ler gerçek verileri döndürecek.

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ── Tipler ────────────────────────────────────────────────────────

export interface ApiUser {
  id: string;
  email: string;
  company: string;
}

export interface ApiDatabase {
  id: string;
  filename: string;
  label: string;
  uploaded_at: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface MeResponse {
  user: ApiUser;
  databases: ApiDatabase[];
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
  label: string
): Promise<ApiDatabase> {
  const form = new FormData();
  form.append("file", file);
  form.append("label", label || file.name.replace(".db", ""));
  return apiFetch<ApiDatabase>("/api/db/upload", {
    method: "POST",
    body: form,
  });
}

export async function apiListDbs(): Promise<ApiDatabase[]> {
  return apiFetch<ApiDatabase[]>("/api/db/list");
}

export async function apiDeleteDb(dbId: string): Promise<void> {
  return apiFetch<void>(`/api/db/${dbId}`, { method: "DELETE" });
}
