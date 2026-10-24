"""
init_db.py
==========
YBS Bitirme Tezi - Modül 1: Veri Katmanı
KOBİ SQLite Veritabanı Başlatma ve Sentetik Veri Yükleme Scripti

Tablolar:
  - Musteriler    : Müşteri kayıtları
  - Kategoriler   : Ürün kategorileri
  - Urunler       : Ürün kataloğu (stok, fiyat, kategori)
  - Siparisler    : Sipariş başlıkları (müşteri, tarih, durum)
  - SiparisDetay  : Sipariş satırları (ürün, adet, birim fiyat)

Güvenlik Notu: Bu script yalnızca veri tabanını KURAR.
Uygulama katmanında yalnızca SELECT sorguları çalıştırılır.
"""

import sqlite3
import random
import os
from datetime import datetime, timedelta

# ── Yapılandırma ──────────────────────────────────────────────────────────────
DB_PATH = os.path.join(os.path.dirname(__file__), "kobi_satis.db")
random.seed(42)  # Tekrarlanabilir sentetik veri

# ── Yardımcı: rastgele tarih üret ────────────────────────────────────────────
def rastgele_tarih(baslangic: str, bitis: str) -> str:
    fmt = "%Y-%m-%d"
    bas = datetime.strptime(baslangic, fmt)
    bit = datetime.strptime(bitis, fmt)
    delta = (bit - bas).days
    return (bas + timedelta(days=random.randint(0, delta))).strftime(fmt)


# ── Tablo Tanımları ───────────────────────────────────────────────────────────
SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Kategoriler (
    KategoriID   INTEGER PRIMARY KEY AUTOINCREMENT,
    KategoriAdi  TEXT    NOT NULL UNIQUE,
    Aciklama     TEXT
);

CREATE TABLE IF NOT EXISTS Musteriler (
    MusteriID    INTEGER PRIMARY KEY AUTOINCREMENT,
    Ad           TEXT    NOT NULL,
    Soyad        TEXT    NOT NULL,
    Sehir        TEXT    NOT NULL,
    Bolge        TEXT    NOT NULL,
    Email        TEXT    UNIQUE,
    Telefon      TEXT,
    KayitTarihi  TEXT    NOT NULL,
    MusteriTipi  TEXT    NOT NULL DEFAULT 'Bireysel'  -- 'Bireysel' | 'Kurumsal'
);

CREATE TABLE IF NOT EXISTS Urunler (
    UrunID       INTEGER PRIMARY KEY AUTOINCREMENT,
    UrunAdi      TEXT    NOT NULL,
    KategoriID   INTEGER NOT NULL REFERENCES Kategoriler(KategoriID),
    BirimFiyat   REAL    NOT NULL CHECK(BirimFiyat > 0),
    StokMiktari  INTEGER NOT NULL DEFAULT 0 CHECK(StokMiktari >= 0),
    Marka        TEXT,
    AktifMi      INTEGER NOT NULL DEFAULT 1  -- 1=Aktif, 0=Pasif
);

CREATE TABLE IF NOT EXISTS Siparisler (
    SiparisID    INTEGER PRIMARY KEY AUTOINCREMENT,
    MusteriID    INTEGER NOT NULL REFERENCES Musteriler(MusteriID),
    SiparisTarihi TEXT   NOT NULL,
    TeslimTarihi  TEXT,
    Durum        TEXT    NOT NULL DEFAULT 'Beklemede',  -- 'Beklemede'|'Kargoda'|'Teslim Edildi'|'İptal'
    OdemeTipi    TEXT    NOT NULL DEFAULT 'Nakit',      -- 'Nakit'|'Kredi Kartı'|'Havale'
    ToplamTutar  REAL    NOT NULL DEFAULT 0.0
);

CREATE TABLE IF NOT EXISTS SiparisDetay (
    DetayID      INTEGER PRIMARY KEY AUTOINCREMENT,
    SiparisID    INTEGER NOT NULL REFERENCES Siparisler(SiparisID),
    UrunID       INTEGER NOT NULL REFERENCES Urunler(UrunID),
    Adet         INTEGER NOT NULL CHECK(Adet > 0),
    BirimFiyat   REAL    NOT NULL CHECK(BirimFiyat > 0),
    IndirimOrani REAL    NOT NULL DEFAULT 0.0 CHECK(IndirimOrani >= 0 AND IndirimOrani < 1),
    SatirToplami REAL    NOT NULL  -- Adet * BirimFiyat * (1 - IndirimOrani)
);
"""

# ── Sentetik Veri ─────────────────────────────────────────────────────────────

KATEGORILER = [
    ("Elektronik",        "Telefon, tablet, bilgisayar ve aksesuar"),
    ("Giyim & Tekstil",   "Kadın, erkek ve çocuk giyim"),
    ("Gıda & İçecek",     "Kuru gıda, içecek ve atıştırmalık"),
    ("Ev & Yaşam",        "Mobilya, dekorasyon ve ev aletleri"),
    ("Kozmetik & Bakım",  "Cilt bakımı, makyaj ve parfüm"),
    ("Spor & Outdoor",    "Spor ekipmanı ve outdoor malzemeleri"),
    ("Kırtasiye & Ofis",  "Kağıt, kalem ve ofis malzemeleri"),
]

ADLAR = [
    "Ali", "Mehmet", "Ahmet", "Mustafa", "İbrahim", "Hüseyin", "Hasan",
    "Ayşe", "Fatma", "Zeynep", "Emine", "Hatice", "Elif", "Meryem",
    "Ömer", "Yusuf", "Emre", "Burak", "Kemal", "Serkan",
    "Selin", "Gül", "Nur", "Leyla", "Derya", "Esra", "Pınar",
    "Berk", "Can", "Cem", "Deniz", "Ege", "Furkan", "Gökhan",
    "İrem", "Jale", "Kaan", "Lale", "Murat", "Nalan",
]

SOYADLAR = [
    "Yılmaz", "Kaya", "Demir", "Çelik", "Şahin", "Doğan", "Arslan",
    "Öztürk", "Aydın", "Erdoğan", "Koç", "Kurt", "Özdemir", "Yıldız",
    "Güneş", "Polat", "Aktaş", "Bulut", "Aksoy", "Çetin",
    "Karaca", "Aslan", "Tekin", "Bozkurt", "Kaplan", "Kılıç", "Avcı",
    "Güler", "Duman", "Eroğlu",
]

SEHIRLER_BOLGE = [
    ("İstanbul",  "Marmara"),
    ("Ankara",    "İç Anadolu"),
    ("İzmir",     "Ege"),
    ("Bursa",     "Marmara"),
    ("Antalya",   "Akdeniz"),
    ("Adana",     "Akdeniz"),
    ("Konya",     "İç Anadolu"),
    ("Gaziantep", "Güneydoğu Anadolu"),
    ("Kayseri",   "İç Anadolu"),
    ("Trabzon",   "Karadeniz"),
    ("Samsun",    "Karadeniz"),
    ("Eskişehir", "İç Anadolu"),
    ("Mersin",    "Akdeniz"),
    ("Diyarbakır","Güneydoğu Anadolu"),
    ("Erzurum",   "Doğu Anadolu"),
]

URUNLER_DATA = [
    # (UrunAdi, KategoriIdx(1-based), BirimFiyat, Stok, Marka)
    ("Samsung Galaxy A54",       1, 8999.90,  45, "Samsung"),
    ("iPhone 15 128GB",          1, 34999.00,  20, "Apple"),
    ("Xiaomi Redmi Note 13",     1, 6499.00,   60, "Xiaomi"),
    ("Huawei Nova 11",           1, 9499.00,   30, "Huawei"),
    ("Laptop Lenovo IdeaPad",    1, 18999.00,  15, "Lenovo"),
    ("Laptop Asus VivoBook",     1, 22500.00,  12, "Asus"),
    ("Kablosuz Kulaklık Sony",   1, 2499.00,   80, "Sony"),
    ("Akıllı Saat Xiaomi Band",  1, 999.00,   120, "Xiaomi"),
    ("Powerbank Anker 20000",    1, 749.00,   200, "Anker"),
    ("Bluetooth Hoparlör JBL",   1, 1899.00,   55, "JBL"),

    ("Erkek Slim Fit Gömlek",    2, 349.90,   150, "Mavi"),
    ("Kadın Triko Kazak",        2, 449.90,   200, "Zara"),
    ("Erkek Spor Eşofman",       2, 599.00,   180, "Nike"),
    ("Kadın Yazlık Elbise",      2, 399.00,   220, "LC Waikiki"),
    ("Çocuk Mont",               2, 529.00,    90, "Columbia"),
    ("Erkek Denim Pantolon",     2, 479.90,   160, "Levi's"),
    ("Kadın Spor Ayakkabı",      2, 1299.00,   70, "Adidas"),
    ("Erkek Kışlık Bot",         2, 1599.00,   45, "Timberland"),

    ("Filtre Kahve 250g",        3, 89.90,    500, "Lavazza"),
    ("Siyah Çay 1kg",            3, 129.90,   800, "Çaykur"),
    ("Zeytinyağı 5L",            3, 549.00,   300, "Komili"),
    ("Organik Bal 500g",         3, 199.90,   400, "Tat"),
    ("Granola Bar 6'lı",         3, 79.90,    600, "Ülker"),
    ("Probiyotik Yoğurt 1kg",    3, 59.90,    350, "Sütaş"),
    ("Makarna 500g",             3, 24.90,    900, "Barilla"),
    ("Domates Salçası 720g",     3, 49.90,    700, "Heinz"),

    ("Koltuk Takımı 3+2+1",      4, 12999.00,  8, "İstikbal"),
    ("Yemek Masası 6 Kişilik",   4, 5499.00,  12, "Bellona"),
    ("Uyku Seti King Size",      4, 1299.00,   40, "Taç"),
    ("Çay Seti 6 Kişilik",       4, 399.00,   100, "Karaca"),
    ("Robotik Süpürge",          4, 3499.00,   25, "Roborock"),
    ("Çamaşır Makinesi 9kg",     4, 11999.00,  10, "Arçelik"),
    ("Bulaşık Makinesi",         4, 9999.00,   14, "Bosch"),
    ("Hava Fritözü 6L",          4, 1299.00,   60, "Tefal"),

    ("Nemlendirici Krem 50ml",   5, 219.90,   300, "Neutrogena"),
    ("Parfüm Erkek 100ml",       5, 899.00,   150, "Hugo Boss"),
    ("Parfüm Kadın 50ml",        5, 1199.00,  120, "Chanel"),
    ("Fondöten SPF30",           5, 349.00,   200, "Maybelline"),
    ("Saç Bakım Şampuanı 400ml", 5, 129.90,   400, "Pantene"),
    ("Dudak Balmı",              5, 49.90,    500, "Blistex"),

    ("Koşu Ayakkabısı",          6, 1799.00,   80, "Nike"),
    ("Yoga Matı",                6, 299.00,   150, "Decathlon"),
    ("Bisiklet Kaskı",           6, 499.00,    60, "Scott"),
    ("Dambıl Seti 20kg",         6, 899.00,    40, "Tunturi"),
    ("Trekking Montu",           6, 1499.00,   35, "The North Face"),

    ("Dolma Kalem Seti",         7, 149.90,   300, "Pilot"),
    ("A4 Fotokopi Kağıdı 500",   7, 79.90,    800, "HP"),
    ("Ajanda 2025",              7, 129.90,   400, "Letts"),
    ("Yapışkanlı Not Kağıdı",    7, 39.90,    600, "Post-it"),
    ("Hesap Makinesi",           7, 249.90,   200, "Casio"),
]

ODEME_TIPLERI   = ["Nakit", "Kredi Kartı", "Havale"]
ODEME_AGIRLIKLARI = [0.25, 0.60, 0.15]

SIPARIS_DURUMU  = ["Beklemede", "Kargoda", "Teslim Edildi", "İptal"]
DURUM_AGIRLIKLARI = [0.10, 0.15, 0.68, 0.07]

MUSTERI_TIPI    = ["Bireysel", "Kurumsal"]
MUSTERI_AGIRLIKLARI = [0.75, 0.25]


def olustur_email(ad: str, soyad: str, idx: int) -> str:
    temiz = lambda s: (s.lower()
                       .replace("ş", "s").replace("ğ", "g").replace("ı", "i")
                       .replace("ö", "o").replace("ü", "u").replace("ç", "c")
                       .replace("İ", "i").replace("Ş", "s").replace("Ğ", "g"))
    domainler = ["gmail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"]
    return f"{temiz(ad)}.{temiz(soyad)}{idx}@{random.choice(domainler)}"


def olustur_telefon() -> str:
    prefixler = ["532", "542", "505", "551", "553", "554", "555", "556",
                 "507", "501", "537", "538", "539", "545", "546"]
    return f"0{random.choice(prefixler)} {random.randint(100,999)} {random.randint(10,99)} {random.randint(10,99)}"


def init_database():
    # Varsa eski DB'yi sil → temiz başlat
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        print(f"[✓] Eski veritabanı silindi: {DB_PATH}")

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.executescript(SCHEMA_SQL)
    conn.commit()
    print("[✓] Şema oluşturuldu (6 tablo)")

    # ── 1. Kategoriler ────────────────────────────────────────────────────────
    cur.executemany(
        "INSERT INTO Kategoriler (KategoriAdi, Aciklama) VALUES (?, ?)",
        KATEGORILER
    )
    conn.commit()
    print(f"[✓] Kategoriler yüklendi: {len(KATEGORILER)} kayıt")

    # ── 2. Müşteriler (150 kayıt) ────────────────────────────────────────────
    musteriler = []
    for i in range(1, 151):
        ad     = random.choice(ADLAR)
        soyad  = random.choice(SOYADLAR)
        sehir, bolge = random.choice(SEHIRLER_BOLGE)
        email  = olustur_email(ad, soyad, i)
        tel    = olustur_telefon()
        kayit  = rastgele_tarih("2021-01-01", "2024-06-30")
        tip    = random.choices(MUSTERI_TIPI, MUSTERI_AGIRLIKLARI)[0]
        musteriler.append((ad, soyad, sehir, bolge, email, tel, kayit, tip))

    cur.executemany(
        """INSERT INTO Musteriler
           (Ad, Soyad, Sehir, Bolge, Email, Telefon, KayitTarihi, MusteriTipi)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        musteriler
    )
    conn.commit()
    print(f"[✓] Müşteriler yüklendi: {len(musteriler)} kayıt")

    # ── 3. Ürünler ───────────────────────────────────────────────────────────
    cur.executemany(
        """INSERT INTO Urunler
           (UrunAdi, KategoriID, BirimFiyat, StokMiktari, Marka, AktifMi)
           VALUES (?, ?, ?, ?, ?, 1)""",
        URUNLER_DATA
    )
    conn.commit()
    print(f"[✓] Ürünler yüklendi: {len(URUNLER_DATA)} kayıt")

    # ── 4 & 5. Siparişler + SiparisDetay (600 sipariş, ~1400 detay satırı) ──
    urun_ids        = list(range(1, len(URUNLER_DATA) + 1))
    musteri_ids     = list(range(1, 151))
    siparis_sayisi  = 600

    siparis_rows = []
    detay_rows   = []

    # Tarih dağılımı: 2023 Q1 – 2025 Q1 (gerçekçi sezonluk dağılım)
    for _ in range(siparis_sayisi):
        m_id    = random.choice(musteri_ids)
        s_tar   = rastgele_tarih("2023-01-01", "2025-03-31")
        durum   = random.choices(SIPARIS_DURUMU, DURUM_AGIRLIKLARI)[0]
        odeme   = random.choices(ODEME_TIPLERI, ODEME_AGIRLIKLARI)[0]

        # Teslim tarihi: Teslim Edildi veya Kargoda ise +2/+7 gün
        if durum in ("Teslim Edildi", "Kargoda"):
            s_dt      = datetime.strptime(s_tar, "%Y-%m-%d")
            t_delta   = random.randint(2, 7)
            t_tar     = (s_dt + timedelta(days=t_delta)).strftime("%Y-%m-%d")
        else:
            t_tar = None

        siparis_rows.append((m_id, s_tar, t_tar, durum, odeme, 0.0))

    cur.executemany(
        """INSERT INTO Siparisler
           (MusteriID, SiparisTarihi, TeslimTarihi, Durum, OdemeTipi, ToplamTutar)
           VALUES (?, ?, ?, ?, ?, ?)""",
        siparis_rows
    )
    conn.commit()

    # Her sipariş için 1-4 ürün satırı
    siparis_ids = [row[0] for row in cur.execute("SELECT SiparisID FROM Siparisler").fetchall()]

    for s_id in siparis_ids:
        kac_urun = random.randint(1, 4)
        secilen  = random.sample(urun_ids, min(kac_urun, len(urun_ids)))
        siparis_toplam = 0.0

        for u_id in secilen:
            urun_row = cur.execute(
                "SELECT BirimFiyat FROM Urunler WHERE UrunID = ?", (u_id,)
            ).fetchone()
            birim_f  = urun_row[0]
            adet     = random.randint(1, 5)
            indirim  = random.choices(
                [0.0, 0.05, 0.10, 0.15, 0.20],
                [0.50, 0.20, 0.15, 0.10, 0.05]
            )[0]
            satir_t  = round(adet * birim_f * (1 - indirim), 2)
            siparis_toplam += satir_t
            detay_rows.append((s_id, u_id, adet, birim_f, indirim, satir_t))

        cur.execute(
            "UPDATE Siparisler SET ToplamTutar = ? WHERE SiparisID = ?",
            (round(siparis_toplam, 2), s_id)
        )

    cur.executemany(
        """INSERT INTO SiparisDetay
           (SiparisID, UrunID, Adet, BirimFiyat, IndirimOrani, SatirToplami)
           VALUES (?, ?, ?, ?, ?, ?)""",
        detay_rows
    )
    conn.commit()
    print(f"[✓] Siparişler yüklendi : {len(siparis_ids)} sipariş")
    print(f"[✓] SiparisDetay yüklendi: {len(detay_rows)} satır")

    # ── Doğrulama Özeti ──────────────────────────────────────────────────────
    print("\n" + "=" * 55)
    print("  VERİTABANI ÖZET RAPORU")
    print("=" * 55)
    tablolar = ["Kategoriler", "Musteriler", "Urunler", "Siparisler", "SiparisDetay"]
    for t in tablolar:
        n = cur.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        print(f"  {t:<20}: {n:>5} kayıt")

    toplam_ciro = cur.execute(
        "SELECT SUM(ToplamTutar) FROM Siparisler WHERE Durum != 'İptal'"
    ).fetchone()[0]
    print(f"\n  Toplam Ciro (İptal hariç): {toplam_ciro:>12,.2f} ₺")
    print("=" * 55)
    print(f"\n[✓] Veritabanı hazır → {DB_PATH}\n")

    conn.close()


if __name__ == "__main__":
    init_database()
