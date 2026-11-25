// lib/mockData.ts
// ──────────────────────────────────────────────────────────────────
// Gerçekçi mock veri — Modül 2 (FastMCP backend) entegrasyonuna kadar kullanılır

export interface QueryColumn {
  key: string;
  label: string;
  type: "text" | "number" | "currency" | "badge" | "percent";
}

export interface ChartDataPoint {
  name: string;
  value: number;
  value2?: number;
  fill?: string;
}

export interface MockResponse {
  id: string;
  sql: string;
  executionTimeMs: number;
  summary: string;
  insight: string;
  /** Yönetici Özeti maddeleri (backend'den "• " ile ayrılmış veya satır satır) */
  executiveSummaryItems?: string[];
  /** Kullanıcının doğal dil sorusu (rapor çıktısı için) */
  naturalQuery?: string;
  columns: QueryColumn[];
  rows: Record<string, string | number>[];
  chartData: ChartDataPoint[];
  chartTitle: string;
  chartType: "bar" | "line" | "pie" | "composed";
  xAxisKey: string;
  valueKey: string;
  valueLabel?: string;
  isError?: boolean;
  error?: string;
}

// ── 1. En Çok Satan Ürünler ────────────────────────────────────────
const topProducts: MockResponse = {
  id: "top-products",
  sql: `SELECT u.UrunAdi, k.KategoriAdi,
       SUM(sd.Adet) AS toplam_adet,
       ROUND(SUM(sd.SatirToplami), 2) AS net_ciro
FROM SiparisDetay sd
  JOIN Urunler u ON sd.UrunID = u.UrunID
  JOIN Kategoriler k ON u.KategoriID = k.KategoriID
  JOIN Siparisler s ON sd.SiparisID = s.SiparisID
WHERE s.Durum != 'İptal'
GROUP BY u.UrunID
ORDER BY net_ciro DESC
LIMIT 5;`,
  executionTimeMs: 187,
  summary: "En Yüksek Cirolu 5 Ürün",
  insight:
    "iPhone 15 128GB, toplam 1.67M ₺ ciro ile açık ara birinci sıradadır. Elektronik kategorisi ilk 5'in 3'ünü oluşturmakta olup satış gücü bu segmentte yoğunlaşmaktadır. Stok yönetiminde Elektronik kategorisine öncelik verilmesi önerilir.",
  columns: [
    { key: "urun",       label: "Ürün Adı",     type: "text"     },
    { key: "kategori",   label: "Kategori",      type: "badge"    },
    { key: "adet",       label: "Satış Adedi",   type: "number"   },
    { key: "ciro",       label: "Net Ciro (₺)",  type: "currency" },
  ],
  rows: [
    { urun: "iPhone 15 128GB",       kategori: "Elektronik",      adet: 48, ciro: 1679952 },
    { urun: "Laptop Lenovo IdeaPad", kategori: "Elektronik",      adet: 37, ciro: 702963  },
    { urun: "Koltuk Takımı 3+2+1",   kategori: "Ev & Yaşam",      adet: 22, ciro: 285978  },
    { urun: "Laptop Asus VivoBook",  kategori: "Elektronik",      adet: 29, ciro: 652500  },
    { urun: "Çamaşır Makinesi 9kg",  kategori: "Ev & Yaşam",      adet: 18, ciro: 215982  },
  ],
  chartData: [
    { name: "iPhone 15",   value: 1679952 },
    { name: "Lenovo",      value: 702963  },
    { name: "Asus VB",     value: 652500  },
    { name: "Koltuk T.",   value: 285978  },
    { name: "Çamaşır M.", value: 215982  },
  ],
  chartTitle: "Net Ciro (₺) — İlk 5 Ürün",
  chartType: "bar",
  xAxisKey: "name",
  valueKey: "value",
};

// ── 2. Stoku Azalan Ürünler ───────────────────────────────────────
const lowStock: MockResponse = {
  id: "low-stock",
  sql: `SELECT u.UrunAdi, k.KategoriAdi,
       u.StokMiktari, u.BirimFiyat, u.Marka
FROM Urunler u
  JOIN Kategoriler k ON u.KategoriID = k.KategoriID
WHERE u.StokMiktari < 20 AND u.AktifMi = 1
ORDER BY u.StokMiktari ASC;`,
  executionTimeMs: 92,
  summary: "Kritik Stok Seviyesindeki Ürünler (< 20 adet)",
  insight:
    "Toplam 6 ürün kritik stok seviyesinin altında bulunmaktadır. Koltuk Takımı (8 adet) ve Yemek Masası (12 adet) acil tedarik gerektirmektedir. Elektronik kategorisinde ise Asus VivoBook ve Çamaşır Makinesi yakın vadede stoğu bitecek ürünler arasındadır.",
  columns: [
    { key: "urun",   label: "Ürün Adı",        type: "text"     },
    { key: "marka",  label: "Marka",            type: "badge"    },
    { key: "stok",   label: "Stok (Adet)",      type: "number"   },
    { key: "fiyat",  label: "Birim Fiyat (₺)",  type: "currency" },
  ],
  rows: [
    { urun: "Koltuk Takımı 3+2+1",   marka: "İstikbal",  stok: 8,  fiyat: 12999 },
    { urun: "Yemek Masası 6 Kişilik", marka: "Bellona",   stok: 12, fiyat: 5499  },
    { urun: "Laptop Asus VivoBook",   marka: "Asus",      stok: 12, fiyat: 22500 },
    { urun: "Çamaşır Makinesi 9kg",   marka: "Arçelik",   stok: 10, fiyat: 11999 },
    { urun: "Bulaşık Makinesi",       marka: "Bosch",     stok: 14, fiyat: 9999  },
    { urun: "iPhone 15 128GB",        marka: "Apple",     stok: 20, fiyat: 34999 },
  ],
  chartData: [
    { name: "Koltuk T.",    value: 8  },
    { name: "Çamaşır M.",  value: 10 },
    { name: "Yemek Masası", value: 12 },
    { name: "Asus VB",      value: 12 },
    { name: "Bulaşık M.",   value: 14 },
    { name: "iPhone 15",    value: 20 },
  ],
  chartTitle: "Stok Miktarı (Adet) — Kritik Seviye",
  chartType: "bar",
  xAxisKey: "name",
  valueKey: "value",
};

// ── 3. Bu Ay Toplam Ciro ──────────────────────────────────────────
const monthlyCiro: MockResponse = {
  id: "monthly-revenue",
  sql: `SELECT strftime('%Y-%m', SiparisTarihi) AS ay,
       COUNT(*) AS siparis_sayisi,
       ROUND(SUM(ToplamTutar), 2) AS aylik_ciro
FROM Siparisler
WHERE strftime('%Y', SiparisTarihi) = '2024'
  AND Durum != 'İptal'
GROUP BY ay
ORDER BY ay;`,
  executionTimeMs: 134,
  summary: "2024 Yılı Aylık Ciro Analizi",
  insight:
    "2024 yılında en yüksek ciro Kasım ayında 1.28M ₺ ile gerçekleşmiştir; bu durum yılsonu kampanyalarının etkisiyle örtüşmektedir. Temmuz–Eylül döneminde görülen düşüş mevsimsellik etkisini yansıtmaktadır. Yıllık toplam ciro 11.2M ₺ olup bir önceki yıla göre %14 büyüme gözlemlenmektedir.",
  columns: [
    { key: "ay",      label: "Ay",              type: "text"   },
    { key: "siparis", label: "Sipariş Sayısı",  type: "number" },
    { key: "ciro",    label: "Aylık Ciro (₺)",  type: "currency" },
  ],
  rows: [
    { ay: "2024-01", siparis: 38, ciro: 842310  },
    { ay: "2024-02", siparis: 35, ciro: 731540  },
    { ay: "2024-03", siparis: 42, ciro: 968430  },
    { ay: "2024-04", siparis: 39, ciro: 876290  },
    { ay: "2024-05", siparis: 44, ciro: 1012870 },
    { ay: "2024-06", siparis: 36, ciro: 819340  },
    { ay: "2024-07", siparis: 31, ciro: 689120  },
    { ay: "2024-08", siparis: 28, ciro: 612480  },
    { ay: "2024-09", siparis: 33, ciro: 745690  },
    { ay: "2024-10", siparis: 47, ciro: 1098760 },
    { ay: "2024-11", siparis: 54, ciro: 1282450 },
    { ay: "2024-12", siparis: 49, ciro: 1142680 },
  ],
  chartData: [
    { name: "Oca", value: 842310  },
    { name: "Şub", value: 731540  },
    { name: "Mar", value: 968430  },
    { name: "Nis", value: 876290  },
    { name: "May", value: 1012870 },
    { name: "Haz", value: 819340  },
    { name: "Tem", value: 689120  },
    { name: "Ağu", value: 612480  },
    { name: "Eyl", value: 745690  },
    { name: "Eki", value: 1098760 },
    { name: "Kas", value: 1282450 },
    { name: "Ara", value: 1142680 },
  ],
  chartTitle: "2024 Aylık Ciro (₺)",
  chartType: "line",
  xAxisKey: "name",
  valueKey: "value",
};

// ── 4. Bölge Bazlı Satış ──────────────────────────────────────────
const regionalSales: MockResponse = {
  id: "regional-sales",
  sql: `SELECT m.Bolge,
       COUNT(DISTINCT m.MusteriID) AS musteri_sayisi,
       COUNT(s.SiparisID)          AS siparis_sayisi,
       ROUND(SUM(s.ToplamTutar), 2) AS toplam_ciro
FROM Siparisler s
  JOIN Musteriler m ON s.MusteriID = m.MusteriID
WHERE s.Durum != 'İptal'
GROUP BY m.Bolge
ORDER BY toplam_ciro DESC;`,
  executionTimeMs: 215,
  summary: "Bölge Bazlı Satış & Ciro Dağılımı",
  insight:
    "İç Anadolu bölgesi 3.8M ₺ ciro ve 138 sipariş ile birinci sıradadır. Marmara bölgesi müşteri sayısında öne çıksa da ortalama sipariş değeri bakımından Akdeniz bölgesi daha yüksek performans göstermektedir. Karadeniz ve Doğu Anadolu bölgelerinde pazarlama yatırımı artırılabilir.",
  columns: [
    { key: "bolge",   label: "Bölge",           type: "text"     },
    { key: "musteri", label: "Müşteri",          type: "number"   },
    { key: "siparis", label: "Sipariş",          type: "number"   },
    { key: "ciro",    label: "Ciro (₺)",         type: "currency" },
  ],
  rows: [
    { bolge: "İç Anadolu",           musteri: 32, siparis: 138, ciro: 3842170 },
    { bolge: "Akdeniz",              musteri: 28, siparis: 137, ciro: 3621490 },
    { bolge: "Marmara",              musteri: 41, siparis: 132, ciro: 2987340 },
    { bolge: "Güneydoğu Anadolu",    musteri: 22, siparis: 105, ciro: 2341820 },
    { bolge: "Ege",                  musteri: 15, siparis:  68, ciro: 1298760 },
    { bolge: "Karadeniz",            musteri: 18, siparis:  75, ciro: 1187450 },
    { bolge: "Doğu Anadolu",         musteri:  8, siparis:  26, ciro:  542700 },
  ],
  chartData: [
    { name: "İç Anadolu",        value: 3842170 },
    { name: "Akdeniz",           value: 3621490 },
    { name: "Marmara",           value: 2987340 },
    { name: "G.D. Anadolu",      value: 2341820 },
    { name: "Ege",               value: 1298760 },
    { name: "Karadeniz",         value: 1187450 },
    { name: "Doğu Anadolu",      value: 542700  },
  ],
  chartTitle: "Bölge Bazlı Ciro (₺)",
  chartType: "bar",
  xAxisKey: "name",
  valueKey: "value",
};

// ── 5. İptal Edilen Siparişler ────────────────────────────────────
const cancelledOrders: MockResponse = {
  id: "cancelled-orders",
  sql: `SELECT m.Sehir,
       COUNT(CASE WHEN s.Durum = 'İptal' THEN 1 END) AS iptal_sayisi,
       COUNT(s.SiparisID)                             AS toplam_siparis,
       ROUND(COUNT(CASE WHEN s.Durum = 'İptal' THEN 1 END) * 100.0
             / COUNT(s.SiparisID), 2)                 AS iptal_orani
FROM Siparisler s
  JOIN Musteriler m ON s.MusteriID = m.MusteriID
GROUP BY m.Sehir
HAVING COUNT(s.SiparisID) >= 5
ORDER BY iptal_orani DESC
LIMIT 8;`,
  executionTimeMs: 163,
  summary: "Şehir Bazlı İptal Oranı (min. 5 sipariş)",
  insight:
    "Gaziantep ve Diyarbakır, %11 üzeri iptal oranıyla dikkat çekmektedir. Bu şehirlerde teslimat gecikmeleri veya müşteri memnuniyetsizliği kaynaklı sorunlar araştırılmalıdır. İstanbul, yüksek sipariş hacmine rağmen %6.5 iptal oranıyla görece iyi performans sergilemektedir.",
  columns: [
    { key: "sehir",   label: "Şehir",             type: "text"    },
    { key: "iptal",   label: "İptal Sayısı",       type: "number"  },
    { key: "toplam",  label: "Toplam Sipariş",     type: "number"  },
    { key: "oran",    label: "İptal Oranı (%)",    type: "percent" },
  ],
  rows: [
    { sehir: "Gaziantep",  iptal: 9,  toplam: 78,  oran: 11.54 },
    { sehir: "Diyarbakır", iptal: 7,  toplam: 62,  oran: 11.29 },
    { sehir: "Adana",      iptal: 8,  toplam: 82,  oran: 9.76  },
    { sehir: "Trabzon",    iptal: 4,  toplam: 43,  oran: 9.30  },
    { sehir: "Konya",      iptal: 5,  toplam: 58,  oran: 8.62  },
    { sehir: "Bursa",      iptal: 7,  toplam: 92,  oran: 7.61  },
    { sehir: "İstanbul",   iptal: 12, toplam: 185, oran: 6.49  },
    { sehir: "Ankara",     iptal: 6,  toplam: 98,  oran: 6.12  },
  ],
  chartData: [
    { name: "Gaziantep",  value: 11.54 },
    { name: "Diyarbakır", value: 11.29 },
    { name: "Adana",      value: 9.76  },
    { name: "Trabzon",    value: 9.30  },
    { name: "Konya",      value: 8.62  },
    { name: "Bursa",      value: 7.61  },
    { name: "İstanbul",   value: 6.49  },
    { name: "Ankara",     value: 6.12  },
  ],
  chartTitle: "Şehir Bazlı İptal Oranı (%)",
  chartType: "bar",
  xAxisKey: "name",
  valueKey: "value",
};

// ── Generic fallback ──────────────────────────────────────────────
const genericResponse: MockResponse = {
  id: "generic",
  sql: `-- Sorgunuz işleniyor...
SELECT * FROM Siparisler
WHERE Durum != 'İptal'
ORDER BY SiparisTarihi DESC
LIMIT 10;`,
  executionTimeMs: 142,
  summary: "Son 10 Aktif Sipariş",
  insight:
    "Sorgulanan veriler başarıyla getirildi. Görüntülenen siparişler en güncel tarihten başlayarak sıralanmıştır. Detaylı analiz için lütfen belirli bir kategori veya tarih aralığı belirtin.",
  columns: [
    { key: "id",     label: "Sipariş No",     type: "number"   },
    { key: "tarih",  label: "Tarih",          type: "text"     },
    { key: "durum",  label: "Durum",          type: "badge"    },
    { key: "odeme",  label: "Ödeme",          type: "badge"    },
    { key: "tutar",  label: "Tutar (₺)",      type: "currency" },
  ],
  rows: [
    { id: 598, tarih: "2025-03-28", durum: "Teslim Edildi", odeme: "Kredi Kartı", tutar: 35490.50 },
    { id: 595, tarih: "2025-03-25", durum: "Kargoda",       odeme: "Havale",      tutar: 12890.00 },
    { id: 591, tarih: "2025-03-21", durum: "Teslim Edildi", odeme: "Kredi Kartı", tutar: 8745.90  },
    { id: 589, tarih: "2025-03-19", durum: "Teslim Edildi", odeme: "Nakit",       tutar: 3290.80  },
    { id: 587, tarih: "2025-03-18", durum: "Kargoda",       odeme: "Kredi Kartı", tutar: 47500.00 },
    { id: 583, tarih: "2025-03-15", durum: "Teslim Edildi", odeme: "Kredi Kartı", tutar: 1599.00  },
    { id: 580, tarih: "2025-03-12", durum: "Beklemede",     odeme: "Havale",      tutar: 24999.00 },
    { id: 578, tarih: "2025-03-10", durum: "Teslim Edildi", odeme: "Nakit",       tutar: 549.00   },
    { id: 575, tarih: "2025-03-08", durum: "Teslim Edildi", odeme: "Kredi Kartı", tutar: 9489.80  },
    { id: 571, tarih: "2025-03-05", durum: "Kargoda",       odeme: "Kredi Kartı", tutar: 18999.00 },
  ],
  chartData: [
    { name: "Mar 5",  value: 18999  },
    { name: "Mar 8",  value: 9490   },
    { name: "Mar 10", value: 549    },
    { name: "Mar 12", value: 24999  },
    { name: "Mar 15", value: 1599   },
    { name: "Mar 18", value: 47500  },
    { name: "Mar 19", value: 3291   },
    { name: "Mar 21", value: 8746   },
    { name: "Mar 25", value: 12890  },
    { name: "Mar 28", value: 35491  },
  ],
  chartTitle: "Son Sipariş Tutarları (₺)",
  chartType: "bar",
  xAxisKey: "name",
  valueKey: "value",
};

export const MOCK_RESPONSES: Record<string, MockResponse> = {
  "top-products":   topProducts,
  "low-stock":      lowStock,
  "monthly-revenue": monthlyCiro,
  "regional-sales": regionalSales,
  "cancelled-orders": cancelledOrders,
  "generic":        genericResponse,
};

export const QUICK_SUGGESTIONS = [
  {
    id: "top-products",
    icon: "🏆",
    label: "En çok satan 5 ürün",
    description: "Ciro bazında en iyi performans gösteren ürünler",
    color: "blue",
    category: "Ürün",
  },
  {
    id: "low-stock",
    icon: "⚠️",
    label: "Stoğu kritik ürünler",
    description: "20 adetten az stok kalan ürünlerin listesi",
    color: "amber",
    category: "Stok",
  },
  {
    id: "monthly-revenue",
    icon: "📈",
    label: "2024 aylık ciro analizi",
    description: "Geçen yıl aylık satış ve gelir trendi",
    color: "emerald",
    category: "Finansal",
  },
  {
    id: "regional-sales",
    icon: "🗺️",
    label: "Bölge bazlı satış dağılımı",
    description: "Hangi bölge ne kadar satış yapıyor?",
    color: "violet",
    category: "Analiz",
  },
  {
    id: "cancelled-orders",
    icon: "❌",
    label: "İptal oranı en yüksek şehirler",
    description: "Sipariş iptal oranlarına göre şehir sıralaması",
    color: "rose",
    category: "Operasyon",
  },
] as const;
