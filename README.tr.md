# KOBİ'ler için MCP Destekli Kendi Kendini Onaran Text-to-SQL İş Zekâsı Motoru

*For English documentation: [README.md](README.md)*

**İngilizce Başlık:** *MCP-Assisted Self-Healing Text-to-SQL Business Intelligence Engine for SMEs*

> Bu proje, **Karadeniz Teknik Üniversitesi (KTÜ)** **Yönetim Bilişim Sistemleri (YBS)** Bölümü lisans bitirme tezi kapsamında geliştirilmiştir.

---

## 1. Proje Özeti

Küçük ve orta ölçekli işletmeler (KOBİ'ler) operasyonel verilerini çoğunlukla ilişkisel veritabanlarında, elektronik tablolarda ve CSV dosyalarında tutmakta; ancak anlık analizler için teknik SQL bilgisine veya özel veri mühendisliği desteğine erişememektedir. Bu proje, kullanıcıların doğal dilde (Türkçe) sorduğu soruları çalıştırılabilir SQLite sorgularına dönüştüren, sonuçları görselleştiren ve yönetici karar özetleri üreten bir İş Zekâsı (BI) motoru sunar.

**Hedef Kitle:**
- **Operasyonel Yöneticiler** (mağaza amirleri, depo sorumluları, saha yöneticileri): anlık stok kontrolleri, günlük sipariş takibi ve hızlı durum sorguları.
- **Taktiksel Yöneticiler** (satış, finans ve pazarlama yöneticileri): dönemsel kârlılık, kategori bazlı satış dağılımları ve müşteri harcama analizleri.

**Temel Yetenekler:**
- Çoklu formatta veri yükleme (`.db`, `.sqlite`, `.sql`, `.csv`, `.xlsx`, `.xls`), otomatik SQLite dönüşümü ve KOBİ alan uygunluk denetimi.
- Dinamik şema iç gözlemi ve çalışma zamanı hata onarımı ile doğal dilden SQL'e çeviri.
- Etkileşimli veri tabloları, Recharts grafikleri, yönetici özetleri, sorgu geçmişi ve yazdırmaya hazır PDF raporlama.

---

## 2. Mimari ve Temel Özellikler

- **MCP Esintili Dinamik Şema Enjeksiyonu:** Veritabanı tabloları, sütun adları, veri tipleri ve yabancı anahtar (foreign-key) ilişkileri çalışma zamanında SQLite `PRAGMA` meta verileri üzerinden (`_read_schema`, `_schema_to_text`) okunur ve kategorik örnek değerlerle birlikte LLM bağlamına enjekte edilir.
- **Kendi Kendini Onaran (Self-Healing) Döngü (`MAX_RETRIES = 1`):** Üretilen SQL sorgusu çalışma zamanında `sqlite3.Error` hatası verirse, sistem hata mesajını yakalayıp modele geri besler ve sorgunun otonom olarak onarılıp yeniden çalıştırılmasını sağlar (en fazla 1 yeniden deneme).
- **Gemini Model Yedekleme (Fallback) Stratejisi:** Birincil model olarak `gemini-3.6-flash` kullanılır (20 saniye istek zaman aşımı ile). Kota, hız sınırı, zaman aşımı veya erişilebilirlik hatalarında (`400`, `404`, `429`, `500`, `503`, `504`) sırasıyla `gemini-3.5-flash`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash` ve `gemini-3.7-flash` modellerine geçiş yapılır; bilinen KOBİ sorgu kalıpları için deterministik yerel SQL yedeklemesi de bulunur.
- **Fast-Path Optimizasyonu:** Önceden doğrulanmış hızlı öneri kartları (`quick_suggestion_id`) ve normalize edilmiş Türkçe KOBİ sorgu kalıpları LLM çıkarımını atlayarak doğrudan SQLite üzerinde çalıştırılır ve yerel özet üretilir.
- **Salt-Okunur (Read-Only) SQL Güvenliği:** Tüm sorgular düzenli ifade tabanlı güvenlik filtresinden (`_is_safe_sql`) geçer; `DROP`, `DELETE`, `UPDATE`, `INSERT`, `ALTER`, `CREATE`, `TRUNCATE`, `REPLACE`, `ATTACH` ve `DETACH` komutları engellenir, yalnızca salt-okunur `SELECT` sorgularına izin verilir.
- **Çok Kiracılı (Multi-Tenant) İzolasyon ve IndexedDB Kalıcılığı:** Kullanıcı hesapları, oturum belirteçleri, yüklenen veritabanları ve sorgu geçmişleri kullanıcı bazında izole edilir (yerelde `backend/user_data/<user_id>/`, Vercel sunucusuz ortamında `/tmp/kobi_user_data`). Ön yüz, yüklenen veritabanı dosyalarını ve sorgu geçmişini tarayıcıdaki **IndexedDB** üzerinde (`dbBackupStore.ts`, `historyStore.ts`; geçmiş için `localStorage` yedeği ile) saklayarak durumsuz (stateless) yeniden başlatmalarda otomatik geri yükleme sağlar.
- **PDF Raporlama:** Sorgu sonuçları, grafikler, SQL ifadeleri ve yönetici özetleri özel `@media print` görünümü (`ResultDashboard.tsx`) aracılığıyla biçimlendirilmiş PDF raporu olarak dışa aktarılabilir.

---

## 3. Teknoloji Yığını

### Arka Uç (Backend)
- **Çatı:** Python, FastAPI (`0.111.0`), Uvicorn (`0.30.1`)
- **LLM SDK:** `google-genai` (`1.16.0`)
- **Veri İşleme:** `pandas` (`2.2.2`), `openpyxl` (`3.1.4`), `python-multipart` (`0.0.9`)
- **Yapılandırma:** `python-dotenv` (`1.0.1`)

### Ön Yüz (Frontend)
- **Çatı:** Next.js (`^14.2.5`), React (`^18.3.1`), TypeScript (`^5.5.3`)
- **Stil ve İkonlar:** Tailwind CSS (`^3.4.6`), `lucide-react` (`^0.400.0`), `clsx` (`^2.1.1`)
- **Görselleştirme:** Recharts (`^2.12.7`)

### Veritabanı ve Kalıcılık
- **Sorgu Motoru:** SQLite (`sqlite3`)
- **Sunucu Taraflı Depolama:** `backend/user_data/` altında kullanıcıya özel SQLite dosyaları ve `history.json` (son 100 kayıt), `backend/auth.json` içinde kimlik doğrulama ve meta veriler
- **İstemci Taraflı Kalıcılık:** Tarayıcı IndexedDB (`dbBackupStore.ts`, `historyStore.ts`)
- **Dağıtım Hedefi:** Vercel (`vercel.json` ile `/api/(.*)` istekleri `api/index.py` üzerine, `/(.*)` istekleri `frontend/` üzerine yönlendirilir)

---

## 4. Proje Yapısı

```text
bitirme_tezi/
├── api/
│   └── index.py                     # backend/main.py dosyasını içe aktaran Vercel sunucusuz giriş noktası
├── backend/
│   ├── main.py                      # FastAPI uygulaması: auth, yükleme/dönüşüm, şema okuma, Text-to-SQL, self-healing
│   ├── requirements.txt             # Backend Python bağımlılıkları
│   └── start.sh                     # Bağımlılıkları kurup Uvicorn'u başlatan yardımcı betik
├── frontend/
│   ├── app/                         # Next.js App Router sayfaları ve global stiller
│   ├── components/                  # Arayüz bileşenleri (AuthPage, SearchBar, ResultDashboard, AnalyticsChart, DataTable vb.)
│   ├── lib/                         # API istemcisi, AuthContext, IndexedDB depoları (dbBackupStore, historyStore), yardımcılar
│   ├── public/                      # Statik ikonlar ve varlıklar
│   ├── next.config.mjs              # Next.js yapılandırması (60MB gövde boyutu sınırı)
│   ├── package.json                 # Frontend bağımlılıkları ve npm betikleri
│   └── tailwind.config.ts           # Tailwind CSS yapılandırması
├── create_benchmark_db.py           # 50 soruluk benchmark SQLite veritabanını oluşturan betik
├── init_db.py                       # Örnek KOBİ satış veritabanını (kobi_satis.db) oluşturan betik
├── run_benchmark.py                 # 50 soruluk benchmark değerlendirme betiği
├── test_questions.json              # Benchmark soru seti
├── Benchmark_Sonuclari_50_Soru.xlsx # Kaydedilmiş 50 soruluk benchmark sonuçları
├── requirements.txt                 # Kök dizin Python bağımlılıkları (backend/requirements.txt ile eşleşir)
└── vercel.json                      # Vercel monorepo derleme ve yönlendirme yapılandırması
```

---

## 5. Ön Koşullar ve Kurulum Adımları

### Ön Koşullar
- **Python:** 3.10+ (geliştirmede 3.12 kullanılmıştır)
- **Node.js:** 18+ ve `npm`
- **Google Gemini API Anahtarı:** LLM tabanlı Text-to-SQL ve yönetici özetleri için gereklidir

### 1. Ortam Değişkenleri Yapılandırması

`backend/` dizini içinde bir `.env` dosyası oluşturun (`.env` dosyalarını veya gerçek API anahtarlarını asla git deposuna eklemeyin):

```env
GEMINI_API_KEY=your_api_key_here
```

İsteğe bağlı olarak, backend farklı bir adreste çalışıyorsa `frontend/.env.local` dosyası oluşturabilirsiniz:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

*(Belirtilmezse ön yüz `localhost` üzerinde varsayılan olarak `http://localhost:8000` adresini kullanır.)*

### 2. Backend Kurulumu

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows için: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Alternatif olarak `./backend/start.sh` betiği çalıştırılabilir. İlk başlatmada `backend/user_data/` ve `backend/auth.json` mevcut değilse otomatik olarak oluşturulur.

### 3. Frontend Kurulumu

Ayrı bir terminalde:

```bash
cd frontend
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

**Kullanılabilir Frontend Betikleri (`frontend/package.json`):**
- `npm run dev` — Next.js geliştirme sunucusunu başlatır
- `npm run build` — Üretim (production) derlemesini oluşturur
- `npm run start` — Üretim sunucusunu başlatır
- `npm run lint` — ESLint denetimini çalıştırır

---

## 6. Kullanım Akışı

1. **Kimlik Doğrulama:** Giriş ekranından şirket hesabı oluşturun veya mevcut hesabınızla oturum açın.
2. **Veritabanı Yükleme veya Seçme:** Yükleme penceresinden `.db`, `.sqlite`, `.sql`, `.csv`, `.xlsx` veya `.xls` dosyası yükleyin. SQLite dışındaki dosyalar SQLite tablolarına dönüştürülür, KOBİ alan uygunluğu denetlenir ve IndexedDB'de yedeklenir.
3. **Doğal Dilde Sorgulama:** Arama çubuğuna Türkçe bir analiz sorusu yazın veya dinamik olarak üretilen hızlı öneri kartlarından birini seçin.
4. **Sonuçları İnceleme:** Üretilen SQL sorgusunu, tablo çıktısını, Recharts grafiğini ve doğal dildeki yönetici özetini inceleyin.
5. **PDF Dışa Aktarma:** Sonuç panelindeki yazdırma/dışa aktarma düğmesini kullanarak sorguyu, özeti, grafiği ve veri tablosunu içeren biçimlendirilmiş PDF raporu oluşturun.

---

## 7. Benchmark Özeti

Sistem, 50 soruluk KOBİ analitik benchmark seti (`run_benchmark.py`, `test_questions.json`, `Benchmark_Sonuclari_50_Soru.xlsx`) üzerinde değerlendirilmiştir:

- **Sorgu Yürütme Doğruluğu (Execution Accuracy):** %74
- **Operasyonel Karar Başarısı:** ~%90
- **Ortalama Manuel Sorgu Gecikmesi:** 13,28 sn
- **Self-Healing Tetiklenme Sayısı:** 0

---

## 8. Yazar ve Akademik Bağlam

- **Yazar:** İclal Aca
- **Kurum:** Karadeniz Teknik Üniversitesi (KTÜ)
- **Bölüm:** Yönetim Bilişim Sistemleri Bölümü
- **Tarih:** Aralık 2026
