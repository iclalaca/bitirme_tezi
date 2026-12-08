"""
create_benchmark_db.py
======================
test_questions.json içindeki 50 SQL sorgusunun tamamını hatasız çalıştıracak ve
her birinden boş olmayan (en az 1 satır) anlamlı sonuç döndürecek statik
test_benchmark_50.db SQLite veritabanını oluşturur ve 50/50 doğrulamasını yapar.

Mevcut kobi_satis.db dosyasına kesinlikle dokunmaz.
"""

import json
import os
import random
import sqlite3
from datetime import datetime, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BENCHMARK_DB_PATH = os.path.join(BASE_DIR, "test_benchmark_50.db")
QUESTIONS_PATH = os.path.join(BASE_DIR, "test_questions.json")

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE Kategoriler (
    KategoriID   INTEGER PRIMARY KEY AUTOINCREMENT,
    KategoriAdi  TEXT    NOT NULL UNIQUE,
    Aciklama     TEXT
);

CREATE TABLE Musteriler (
    MusteriID    INTEGER PRIMARY KEY AUTOINCREMENT,
    Ad           TEXT    NOT NULL,
    Soyad        TEXT    NOT NULL,
    Sehir        TEXT    NOT NULL,
    Bolge        TEXT    NOT NULL,
    Email        TEXT    UNIQUE,
    Telefon      TEXT,
    KayitTarihi  TEXT    NOT NULL,
    MusteriTipi  TEXT    NOT NULL DEFAULT 'Bireysel'
);

CREATE TABLE Urunler (
    UrunID       INTEGER PRIMARY KEY AUTOINCREMENT,
    UrunAdi      TEXT    NOT NULL,
    KategoriID   INTEGER NOT NULL REFERENCES Kategoriler(KategoriID),
    BirimFiyat   REAL    NOT NULL CHECK(BirimFiyat > 0),
    StokMiktari  INTEGER NOT NULL DEFAULT 0 CHECK(StokMiktari >= 0),
    Marka        TEXT,
    AktifMi      INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE Siparisler (
    SiparisID     INTEGER PRIMARY KEY AUTOINCREMENT,
    MusteriID     INTEGER NOT NULL REFERENCES Musteriler(MusteriID),
    SiparisTarihi TEXT    NOT NULL,
    TeslimTarihi  TEXT,
    Durum         TEXT    NOT NULL DEFAULT 'Beklemede',
    OdemeTipi     TEXT    NOT NULL DEFAULT 'Nakit',
    ToplamTutar   REAL    NOT NULL DEFAULT 0.0
);

CREATE TABLE SiparisDetay (
    DetayID      INTEGER PRIMARY KEY AUTOINCREMENT,
    SiparisID    INTEGER NOT NULL REFERENCES Siparisler(SiparisID),
    UrunID       INTEGER NOT NULL REFERENCES Urunler(UrunID),
    Adet         INTEGER NOT NULL CHECK(Adet > 0),
    BirimFiyat   REAL    NOT NULL CHECK(BirimFiyat > 0),
    IndirimOrani REAL    NOT NULL DEFAULT 0.0 CHECK(IndirimOrani >= 0 AND IndirimOrani < 1),
    SatirToplami REAL    NOT NULL
);
"""

KATEGORILER = [
    ("Elektronik", "Telefon, tablet, bilgisayar ve aksesuar"),
    ("Giyim & Tekstil", "Kadın, erkek ve çocuk giyim"),
    ("Gıda & İçecek", "Kuru gıda, içecek ve atıştırmalık"),
    ("Ev & Yaşam", "Mobilya, dekorasyon ve ev aletleri"),
    ("Kozmetik & Bakım", "Cilt bakımı, makyaj ve parfüm"),
    ("Spor & Outdoor", "Spor ekipmanı ve outdoor malzemeleri"),
    ("Kırtasiye & Ofis", "Kağıt, kalem ve ofis malzemeleri"),
]

# (UrunAdi, KategoriID, BirimFiyat, StokMiktari, Marka, AktifMi)
URUNLER = [
    ("iPhone 15 Pro 256GB", 1, 49999.00, 12, "Apple", 1),
    ("Laptop Asus ZenBook", 1, 32500.00, 18, "Asus", 1),
    ("Samsung Galaxy S24", 1, 28999.00, 35, "Samsung", 1),
    ("Kablosuz Kulaklık Sony", 1, 3499.00, 80, "Sony", 1),
    ("Powerbank Anker 20000", 1, 1199.00, 150, "Anker", 1),
    ("Eski Model Tablet", 1, 4500.00, 5, "Lenovo", 0),

    ("Nike Air Max Spor Ayakkabı", 2, 4299.00, 40, "Nike", 1),
    ("Nike Dri-FIT Tişört", 2, 1299.00, 95, "Nike", 1),
    ("Erkek Slim Fit Gömlek", 2, 699.00, 120, "Mavi", 1),
    ("Kadın Triko Kazak", 2, 899.00, 110, "Zara", 1),

    ("Organik Zeytinyağı 5L", 3, 1450.00, 60, "Tariş", 1),
    ("Filtre Kahve 1kg", 3, 599.00, 140, "Jacobs", 1),
    ("Bitki Çayı Seti", 3, 199.00, 200, "Doğadan", 1),

    ("Robot Süpürge Roborock", 4, 18500.00, 14, "Roborock", 1),
    ("Çalışma Masası Meşe", 4, 5400.00, 25, "IKEA", 1),
    ("Nevresim Takımı Çift Kişilik", 4, 1650.00, 75, "Taç", 1),

    ("Cilt Bakım Serumu", 5, 1150.00, 90, "La Roche", 1),
    ("Parfüm EDP 100ml", 5, 3800.00, 32, "Calvin Klein", 1),

    ("Nike Koşu Çantası", 6, 1899.00, 48, "Nike", 1),
    ("Kamp Çadırı 4 Kişilik", 6, 6200.00, 16, "Quechua", 1),
    ("Yoga Matı 8mm", 6, 490.00, 130, "Decathlon", 1),

    ("Ergonomik Ofis Koltuğu", 7, 7900.00, 19, "Bürosit", 1),
    ("A4 Fotokopi Kağıdı 5 Paket", 7, 650.00, 300, "Navigator", 1),
    ("Tükenmez Kalem 12li Kutu", 7, 145.00, 250, "Faber-Castell", 1),
]

# (Ad, Soyad, Sehir, Bolge, KayitTarihi, MusteriTipi)
MUSTERILER = [
    ("Ahmet", "Yılmaz", "İstanbul", "Marmara", "2022-11-10", "Kurumsal"),
    ("Ayşe", "Kaya", "İstanbul", "Marmara", "2022-12-05", "Kurumsal"),
    ("Mehmet", "Demir", "İstanbul", "Marmara", "2023-01-14", "Bireysel"),
    ("Zeynep", "Çelik", "İstanbul", "Marmara", "2023-03-20", "Bireysel"),
    ("Burak", "Şahin", "Bursa", "Marmara", "2023-02-11", "Kurumsal"),
    ("Elif", "Doğan", "Bursa", "Marmara", "2023-05-18", "Bireysel"),
    ("Can", "Arslan", "Ankara", "İç Anadolu", "2022-10-22", "Kurumsal"),
    ("Selin", "Öztürk", "Ankara", "İç Anadolu", "2023-01-25", "Bireysel"),
    ("Kemal", "Aydın", "Ankara", "İç Anadolu", "2023-04-02", "Bireysel"),
    ("Deniz", "Erdoğan", "Konya", "İç Anadolu", "2023-06-15", "Kurumsal"),
    ("Emre", "Koç", "İzmir", "Ege", "2022-11-30", "Kurumsal"),
    ("Fatma", "Kurt", "İzmir", "Ege", "2023-02-19", "Bireysel"),
    ("Gökhan", "Özdemir", "İzmir", "Ege", "2023-07-09", "Bireysel"),
    ("Meryem", "Yıldız", "Antalya", "Akdeniz", "2023-01-08", "Kurumsal"),
    ("Murat", "Güneş", "Antalya", "Akdeniz", "2023-03-12", "Bireysel"),
    ("Esra", "Polat", "Adana", "Akdeniz", "2023-05-01", "Bireysel"),
    ("Serkan", "Aktaş", "Gaziantep", "Güneydoğu Anadolu", "2023-02-27", "Kurumsal"),
    ("Pınar", "Bulut", "Gaziantep", "Güneydoğu Anadolu", "2023-08-14", "Bireysel"),
    ("Hüseyin", "Aksoy", "Trabzon", "Karadeniz", "2023-04-19", "Kurumsal"),
    ("Leyla", "Çetin", "Samsun", "Karadeniz", "2023-09-03", "Bireysel"),
    ("Ömer", "Karaca", "Erzurum", "Doğu Anadolu", "2023-06-21", "Kurumsal"),
    ("İrem", "Aslan", "Erzurum", "Doğu Anadolu", "2023-10-11", "Bireysel"),
    # Hiç sipariş vermemiş (pasif) müşteriler (Soru 40 & 50 için):
    ("Kaan", "Tekin", "İstanbul", "Marmara", "2024-01-15", "Bireysel"),
    ("Nalan", "Bozkurt", "Ankara", "İç Anadolu", "2024-04-20", "Bireysel"),
    ("Cem", "Kaplan", "İzmir", "Ege", "2024-07-08", "Kurumsal"),
    ("Lale", "Avcı", "Erzurum", "Doğu Anadolu", "2024-09-12", "Bireysel"),
]


def add_days(date_str: str, days: int) -> str:
    dt = datetime.strptime(date_str, "%Y-%m-%d") + timedelta(days=days)
    return dt.strftime("%Y-%m-%d")


def build_orders(rng: random.Random):
    """
    Tüm 50 sorguyu kapsayacak şekilde deterministik ve zengin sipariş verisi üretir.
    Dönüş: list of (musteri_id, siparis_tarihi, teslim_tarihi, durum, odeme_tipi, items)
    items: list of (urun_id, adet, indirim_orani)
    """
    orders = []

    # 1. VIP müşteriler (toplam >= 100.000 TL): Musteri 1 (İstanbul, Kurumsal), Musteri 7 (Ankara, Kurumsal)
    orders.append((1, "2023-03-15", "2023-03-19", "Teslim Edildi", "Kredi Kartı", [(1, 2, 0.05), (4, 2, 0.10)]))
    orders.append((1, "2024-02-10", "2024-02-14", "Teslim Edildi", "Havale", [(2, 2, 0.0), (14, 1, 0.05)]))
    orders.append((1, "2025-01-20", "2025-01-24", "Teslim Edildi", "Kredi Kartı", [(7, 3, 0.10), (22, 2, 0.05)]))

    orders.append((7, "2023-06-12", "2023-06-16", "Teslim Edildi", "Havale", [(1, 2, 0.0), (15, 2, 0.05)]))
    orders.append((7, "2024-05-18", "2024-05-22", "Teslim Edildi", "Kredi Kartı", [(3, 2, 0.10), (20, 2, 0.0)]))
    orders.append((7, "2025-02-14", None, "Kargoda", "Kredi Kartı", [(2, 1, 0.0), (18, 2, 0.15)]))

    # 2. Sadık müşteriler (50.000 - 100.000 TL): Musteri 2, 11, 14
    orders.append((2, "2023-04-20", "2023-04-24", "Teslim Edildi", "Kredi Kartı", [(2, 1, 0.05), (14, 1, 0.0), (17, 2, 0.10)]))
    orders.append((2, "2024-06-25", "2024-06-29", "Teslim Edildi", "Nakit", [(7, 2, 0.05), (19, 2, 0.10), (23, 5, 0.0)]))
    orders.append((2, "2025-03-02", None, "Beklemede", "Havale", [(4, 2, 0.0), (11, 3, 0.05)]))

    orders.append((11, "2023-08-14", "2023-08-18", "Teslim Edildi", "Havale", [(3, 2, 0.05), (15, 1, 0.0)]))
    orders.append((11, "2024-09-10", "2024-09-15", "Teslim Edildi", "Kredi Kartı", [(14, 1, 0.10), (22, 1, 0.0)]))
    orders.append((11, "2025-01-12", "2025-01-16", "Teslim Edildi", "Kredi Kartı", [(8, 3, 0.0), (18, 2, 0.05)]))

    orders.append((14, "2023-05-05", "2023-05-09", "Teslim Edildi", "Kredi Kartı", [(1, 1, 0.05), (12, 4, 0.0)]))
    orders.append((14, "2024-08-19", "2024-08-23", "Teslim Edildi", "Nakit", [(19, 3, 0.10), (20, 1, 0.0)]))
    orders.append((14, "2025-02-28", None, "Kargoda", "Kredi Kartı", [(9, 4, 0.05), (16, 2, 0.0)]))

    # 3. 2023 ve 2024 boyunca tüm kategorilerde ve 12 ayda düzenli siparişler
    # (Soru 25: 2024 aylık ciro, Soru 38: 2024 kategori kümülatif, Soru 45: 2023 vs 2024 büyüme)
    all_cat_items_2023 = [
        (3, "2023-02-14", "Teslim Edildi", "Kredi Kartı", [(3, 1, 0.05), (10, 2, 0.0)]),
        (5, "2023-04-08", "Teslim Edildi", "Havale", [(11, 3, 0.0), (15, 1, 0.10)]),
        (17, "2023-07-22", "Teslim Edildi", "Nakit", [(17, 3, 0.15), (20, 1, 0.05)]),
        (19, "2023-09-19", "Teslim Edildi", "Kredi Kartı", [(22, 1, 0.0), (8, 2, 0.05)]),
        (21, "2023-11-11", "Teslim Edildi", "Havale", [(4, 2, 0.10), (12, 3, 0.0), (24, 5, 0.0)]),
        (10, "2023-12-03", "Teslim Edildi", "Kredi Kartı", [(18, 2, 0.05), (19, 2, 0.10), (16, 2, 0.0)]),
    ]
    for mid, dt, dur, odm, items in all_cat_items_2023:
        orders.append((mid, dt, add_days(dt, 4), dur, odm, items))

    # 2024'ün 12 ayı için her ay en az 2 sipariş, tüm kategorileri kapsayacak şekilde
    months_2024 = [
        ("2024-01-15", 4, [(4, 2, 0.05), (11, 2, 0.0)]),
        ("2024-02-20", 6, [(7, 2, 0.10), (16, 2, 0.05)]),
        ("2024-03-18", 8, [(15, 2, 0.0), (17, 2, 0.15)]),
        ("2024-04-12", 9, [(19, 2, 0.05), (23, 4, 0.0)]),
        ("2024-05-25", 10, [(3, 1, 0.0), (22, 1, 0.10)]),
        ("2024-06-14", 12, [(8, 3, 0.05), (12, 3, 0.0)]),
        ("2024-07-09", 13, [(14, 1, 0.05), (18, 1, 0.10)]),
        ("2024-08-22", 15, [(20, 2, 0.0), (24, 6, 0.05)]),
        ("2024-09-17", 16, [(5, 3, 0.10), (13, 4, 0.0)]),
        ("2024-10-11", 17, [(9, 3, 0.05), (17, 2, 0.10)]),
        ("2024-11-24", 18, [(4, 2, 0.0), (21, 3, 0.15)]),
        ("2024-12-19", 19, [(2, 1, 0.05), (15, 1, 0.0), (22, 1, 0.05)]),
    ]
    odeme_cycle = ["Kredi Kartı", "Havale", "Nakit"]
    for idx, (dt, mid, items) in enumerate(months_2024):
        orders.append((mid, dt, add_days(dt, 3), "Teslim Edildi", odeme_cycle[idx % 3], items))

    # 4. Yeni segment müşteriler (< 10.000 TL): Musteri 20, 22
    orders.append((20, "2024-10-05", "2024-10-09", "Teslim Edildi", "Nakit", [(13, 2, 0.0), (24, 3, 0.0)]))
    orders.append((22, "2025-01-25", None, "Beklemede", "Kredi Kartı", [(21, 2, 0.05), (12, 1, 0.0)]))

    # 5. Şehir bazlı >= 5 sipariş ve İptal oranı analizi (Soru 42)
    # İstanbul (Musteri 1,2,3,4), Ankara (7,8,9), İzmir (11,12,13), Antalya (14,15), Bursa (5,6)
    extra_orders = [
        # İstanbul iptal ve ek siparişler (toplam >= 8 sipariş)
        (3, "2024-03-04", None, "İptal", "Kredi Kartı", [(4, 1, 0.0)]),
        (4, "2024-07-16", None, "İptal", "Nakit", [(9, 2, 0.0)]),
        (3, "2024-11-02", "2024-11-06", "Teslim Edildi", "Kredi Kartı", [(5, 2, 0.05), (12, 2, 0.0)]),
        (4, "2025-02-08", None, "Kargoda", "Havale", [(10, 2, 0.10), (17, 1, 0.05)]),
        # Ankara iptal ve ek siparişler (toplam >= 6 sipariş)
        (8, "2024-04-21", None, "İptal", "Kredi Kartı", [(7, 1, 0.0)]),
        (9, "2024-09-29", None, "İptal", "Havale", [(16, 2, 0.0)]),
        (8, "2025-03-10", None, "Beklemede", "Nakit", [(11, 2, 0.05), (21, 1, 0.0)]),
        # İzmir iptal ve ek siparişler (toplam >= 6 sipariş)
        (12, "2024-05-11", None, "İptal", "Kredi Kartı", [(18, 1, 0.0)]),
        (13, "2024-10-14", "2024-10-18", "Teslim Edildi", "Nakit", [(9, 2, 0.05), (13, 3, 0.0)]),
        (12, "2025-01-19", "2025-01-23", "Teslim Edildi", "Kredi Kartı", [(4, 1, 0.10), (24, 4, 0.0)]),
        # Antalya iptal ve ek siparişler (toplam >= 5 sipariş)
        (15, "2024-06-03", None, "İptal", "Nakit", [(20, 1, 0.0)]),
        (15, "2025-02-11", "2025-02-15", "Teslim Edildi", "Kredi Kartı", [(7, 1, 0.05), (11, 2, 0.0)]),
        # Bursa iptal ve ek siparişler (toplam >= 5 sipariş)
        (5, "2024-08-08", "2024-08-12", "Teslim Edildi", "Havale", [(3, 1, 0.05), (23, 3, 0.0)]),
        (6, "2024-12-01", None, "İptal", "Kredi Kartı", [(10, 1, 0.0)]),
        (6, "2025-03-18", None, "Beklemede", "Nakit", [(16, 1, 0.0), (21, 2, 0.05)]),
        (5, "2025-01-05", "2025-01-09", "Teslim Edildi", "Kredi Kartı", [(8, 2, 0.10), (19, 1, 0.0)]),
    ]
    orders.extend(extra_orders)

    # 6. Tüm aktif ürünlerin en az bir kez satıldığından emin olalım (Soru 21, 29, 39, 44, 49)
    # Ürün 6 pasif, diğer tüm aktif ürünler yukarıda kullanıldı mı kontrol edelim:
    used_products = {uid for o in orders for (uid, _, _) in o[5]}
    for uid in range(1, len(URUNLER) + 1):
        if URUNLER[uid - 1][5] == 1 and uid not in used_products:
            orders.append((3, "2024-06-15", "2024-06-19", "Teslim Edildi", "Kredi Kartı", [(uid, 2, 0.05)]))

    # Deterministik küçük ek siparişler (sayısal çeşitlilik için)
    rng.seed(42)
    return orders


def create_database():
    if os.path.exists(BENCHMARK_DB_PATH):
        os.remove(BENCHMARK_DB_PATH)

    conn = sqlite3.connect(BENCHMARK_DB_PATH)
    cur = conn.cursor()
    cur.executescript(SCHEMA_SQL)

    # 1. Kategoriler
    cur.executemany(
        "INSERT INTO Kategoriler (KategoriAdi, Aciklama) VALUES (?, ?)",
        KATEGORILER,
    )

    # 2. Müşteriler
    for idx, (ad, soyad, sehir, bolge, kayit, tip) in enumerate(MUSTERILER, start=1):
        email = f"musteri{idx}@ornek.com"
        tel = f"0532{1000000 + idx}"
        cur.execute(
            """
            INSERT INTO Musteriler (Ad, Soyad, Sehir, Bolge, Email, Telefon, KayitTarihi, MusteriTipi)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (ad, soyad, sehir, bolge, email, tel, kayit, tip),
        )

    # 3. Ürünler
    cur.executemany(
        """
        INSERT INTO Urunler (UrunAdi, KategoriID, BirimFiyat, StokMiktari, Marka, AktifMi)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        URUNLER,
    )

    # 4. Siparişler ve Sipariş Detayları
    rng = random.Random(42)
    orders = build_orders(rng)
    for musteri_id, sip_tarih, tes_tarih, durum, odeme, items in orders:
        toplam_tutar = 0.0
        detay_rows = []
        for uid, adet, indirim in items:
            birim_fiyat = URUNLER[uid - 1][2]
            satir_toplami = round(adet * birim_fiyat * (1.0 - indirim), 2)
            toplam_tutar += satir_toplami
            detay_rows.append((uid, adet, birim_fiyat, indirim, satir_toplami))

        toplam_tutar = round(toplam_tutar, 2)
        cur.execute(
            """
            INSERT INTO Siparisler (MusteriID, SiparisTarihi, TeslimTarihi, Durum, OdemeTipi, ToplamTutar)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (musteri_id, sip_tarih, tes_tarih, durum, odeme, toplam_tutar),
        )
        siparis_id = cur.lastrowid

        for uid, adet, birim_fiyat, indirim, satir_toplami in detay_rows:
            cur.execute(
                """
                INSERT INTO SiparisDetay (SiparisID, UrunID, Adet, BirimFiyat, IndirimOrani, SatirToplami)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (siparis_id, uid, adet, birim_fiyat, indirim, satir_toplami),
            )

    conn.commit()
    conn.close()


def verify_all_50_queries() -> bool:
    with open(QUESTIONS_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    sorular = data["sorular"]
    conn = sqlite3.connect(f"file:{BENCHMARK_DB_PATH}?mode=ro", uri=True)
    cur = conn.cursor()

    passed = 0
    failures = []

    for item in sorular:
        qid = item["id"]
        sql = item["sql"]
        try:
            cur.execute(sql)
            rows = cur.fetchall()
            if not rows:
                failures.append((qid, "0 satır döndü", item["soru"]))
                continue

            # Tek satırlı aggregate sorgularda NULL veya 0 kontrolü
            if len(rows) == 1 and len(rows[0]) == 1:
                val = rows[0][0]
                if val is None or (isinstance(val, (int, float)) and val <= 0):
                    failures.append((qid, f"Anlamsız tekil değer: {val}", item["soru"]))
                    continue

            passed += 1
            print(f"[OK] Soru {qid:02d} ({item['seviye']:5s}): {len(rows):2d} satır | İlk satır: {rows[0]}")
        except Exception as exc:
            failures.append((qid, f"SQL Hatası: {exc}", item["soru"]))

    conn.close()

    print("\n" + "=" * 70)
    print(f"TOPLAM DOĞRULAMA: {passed}/{len(sorular)} sorgu başarılı.")
    if failures:
        print("HATALI SORGULAR:")
        for qid, reason, soru in failures:
            print(f"  - Soru {qid}: {reason} | {soru}")
        return False
    return True


if __name__ == "__main__":
    create_database()
    ok = verify_all_50_queries()
    raise SystemExit(0 if ok else 1)
