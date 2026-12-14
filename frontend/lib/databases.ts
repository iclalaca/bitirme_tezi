// Sisteme yüklü / seçilebilir SQLite kaynakları.
// FastMCP backend bağlandığında bu liste API'den gelecek.

import type { ApiQuickSuggestion } from "./api";

export interface DatabaseSource {
  id: string;
  filename: string;
  label: string;
  description: string;
  tables: string[];
  quickSuggestions?: ApiQuickSuggestion[];
}

/** Fallback: gösterim için kullanılan sabit liste (artık demo/mock amaçlı) */
export const DATABASES: DatabaseSource[] = [];

export const DEFAULT_DATABASE_ID = "";

/**
 * Verilen listeden (kullanıcıya özel DB listesi dahil) ID'ye göre arar.
 * Bulunamazsa basit bir placeholder döner — asla null olmaz.
 */
export function getDatabaseById(
  id: string,
  userDatabases: DatabaseSource[] = []
): DatabaseSource {
  const all = [...userDatabases, ...DATABASES];
  return (
    all.find((db) => db.id === id) ?? {
      id,
      filename: id,
      label: id,
      description: "",
      tables: [],
    }
  );
}

/**
 * Backend'den gelen ApiDatabase nesnesini DatabaseSource'a çevirir.
 * Böylece kullanıcının yüklediği DB'ler mevcut dropdown ile tam uyumlu çalışır.
 */
export function apiDbToSource(apiDb: {
  id: string;
  filename: string;
  label: string;
  uploaded_at: string;
  quick_suggestions?: ApiQuickSuggestion[];
}): DatabaseSource {
  return {
    id: apiDb.id,
    filename: apiDb.filename,
    label: apiDb.label || apiDb.filename.replace(".db", ""),
    description: `Yüklendi: ${new Date(apiDb.uploaded_at).toLocaleDateString("tr-TR")}`,
    tables: [],
    quickSuggestions: apiDb.quick_suggestions ?? [],
  };
}
