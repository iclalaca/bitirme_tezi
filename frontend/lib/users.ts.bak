// lib/users.ts
// ──────────────────────────────────────────────────────────────────
// Mock kullanıcı tanımları ve veritabanı yetki haritası.
// Modül 2 (FastMCP backend) entegrasyonunda bu liste API'den gelecek.

export interface MockUser {
  id: string;
  name: string;
  title: string;
  department: string;
  avatar: string; // emoji avatarı
  /** Bu kullanıcının erişebildiği DB id'leri */
  allowedDatabaseIds: string[];
  /** Kullanıcı ilk girişte hangi DB aktif açılsın */
  defaultDatabaseId: string;
}

export const USERS: MockUser[] = [
  {
    id: "user_ahmet",
    name: "Ahmet Yılmaz",
    title: "KOBİ Satış Müdürü",
    department: "Satış",
    avatar: "👨‍💼",
    allowedDatabaseIds: ["kobi_satis", "satis_2024", "musteri_crm"],
    defaultDatabaseId: "kobi_satis",
  },
  {
    id: "user_mehmet",
    name: "Mehmet Demir",
    title: "Depo Sorumlusu",
    department: "Lojistik",
    avatar: "👷",
    allowedDatabaseIds: ["stok_depo"],
    defaultDatabaseId: "stok_depo",
  },
  {
    id: "user_fatma",
    name: "Fatma Şahin",
    title: "Finans Analisti",
    department: "Finans",
    avatar: "👩‍💻",
    allowedDatabaseIds: ["kobi_satis", "satis_2024"],
    defaultDatabaseId: "satis_2024",
  },
  {
    id: "user_ali",
    name: "Ali Kaya",
    title: "Genel Müdür",
    department: "Yönetim",
    avatar: "🏢",
    allowedDatabaseIds: ["kobi_satis", "satis_2024", "stok_depo", "musteri_crm"],
    defaultDatabaseId: "kobi_satis",
  },
];

export const DEFAULT_USER_ID = USERS[0].id;

export function getUserById(id: string): MockUser {
  return USERS.find((u) => u.id === id) ?? USERS[0];
}
