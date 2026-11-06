// Sisteme yüklü / seçilebilir SQLite kaynakları.
// FastMCP backend bağlandığında bu liste API'den gelecek.

export interface DatabaseSource {
  id: string;
  filename: string;
  label: string;
  description: string;
  tables: string[];
}

export const DATABASES: DatabaseSource[] = [
  {
    id: "kobi_satis",
    filename: "kobi_satis.db",
    label: "KOBİ Satış",
    description: "Ana satış, stok ve sipariş veritabanı",
    tables: ["Musteriler", "Kategoriler", "Urunler", "Siparisler", "SiparisDetay"],
  },
  {
    id: "satis_2024",
    filename: "satis_2024.db",
    label: "Satış 2024",
    description: "2024 mali yılı satış arşivi",
    tables: ["Siparisler", "SiparisDetay", "Urunler", "Kategoriler"],
  },
  {
    id: "stok_depo",
    filename: "stok_depo.db",
    label: "Depo & Stok",
    description: "Depo hareketleri ve kritik stok bakiyesi",
    tables: ["Urunler", "StokHareket", "Depolar"],
  },
  {
    id: "musteri_crm",
    filename: "musteri_crm.db",
    label: "Müşteri CRM",
    description: "Müşteri segmentasyonu ve sadakat kayıtları",
    tables: ["Musteriler", "Segmentler", "Kampanyalar"],
  },
];

export const DEFAULT_DATABASE_ID = DATABASES[0].id;

export function getDatabaseById(id: string): DatabaseSource {
  return DATABASES.find((db) => db.id === id) ?? DATABASES[0];
}

/**
 * Belirtilen kullanıcının erişebildiği DB'leri döner.
 * allowedIds listesindeki sıraya göre filtreler — izin yoksa ilk DB fallback.
 */
export function getDatabasesForUser(allowedIds: string[]): DatabaseSource[] {
  const filtered = DATABASES.filter((db) => allowedIds.includes(db.id));
  return filtered.length > 0 ? filtered : [DATABASES[0]];
}
