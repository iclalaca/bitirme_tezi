# YBS Lisans Bitirme Tezi: Model Context Protocol (MCP) Destekli ve Self-Healing Text-to-SQL İş Zekası Motoru

## 1. Proje Özeti ve Amacı

Bu proje; Yönetim Bilişim Sistemleri (YBS) lisans bitirme tezi kapsamında geliştirilmektedir. Amaç, KOBİ ölçeğindeki işletmelerde operasyonel ve taktiksel düzeydeki yöneticilerin teknik SQL bilgisine veya bir yazılımcıya bağımlı kalmadan, doğal dilde (Türkçe) sorular sorarak ilişkisel veri tabanından anlık analitik veri çekebilmelerini ve karar destek grafikleri alabilmelerini sağlamaktır.

## 2. Hedef Kitle

* **Operasyonel Yöneticiler:** Mağaza amirleri, depo sorumluları, saha yöneticileri (Anlık stok, günlük sipariş ve hızlı durum sorguları).
* **Taktiksel Yöneticiler:** Satış, finans, pazarlama departman müdürleri (Dönemsel kârlılık, kategori bazlı satışlar, müşteri harcama analizleri).

## 3. Sistem Mimarisi ve Temel Özellikler

1. **Model Context Protocol (MCP):** Veri tabanı şeması, tablolar ve kolon ilişkileri FastMCP protokolü üzerinden modele dinamik iç gözlemle (introspection) anlık ve standart biçimde sunulur.
2. **Salt-Okunur (Read-Only) Güvenlik:** Veri tabanı bağlantısı kısıtlıdır; DROP, DELETE, UPDATE gibi veri manipülasyonu içeren zararlı sorgular protokol seviyesinde engellenir. Yalnızca SELECT sorguları çalıştırılabilir.
3. **Kendi Kendini Onaran (Self-Healing) Döngü:** Üretilen SQL sorgusu ilişkisel veri tabanında çalışma zamanı (runtime) hatası verirse sistem kilitlenmez. Hata mesajı yakalanıp modele geri beslenir ve model sorguyu otonom olarak düzeltir (max_retries = 3).
4. **Görsel Karar Destek:** Çekilen veri kullanıcıya sadece tablo olarak değil, Plotly grafikleri ve doğal dilde özet kararlar olarak sunulur.

## 4. Teknoloji Yığını (Tech Stack)

* **Backend:** Python, FastAPI, MCP Protocol (FastMCP)
* **Veri Tabanı:** SQLite
* **Frontend:** Next.js (TypeScript/React)
* **Deployment:** Vercel
* **Evaluation Metric:** Execution Accuracy (Sorgu Yürütme Doğruluğu - 1 veya 0)

## 5. Proje Modülleri ve Aşama Planı

* **Modül 1 (Veri Katmanı):** SQLite KOBİ veri tabanı (`init_db.py`) ve 50 senaryo test sorusu (`test_questions.json`).
* **Modül 2 (Arka Plan & Ajan):** FastMCP sunucusu, Pydantic şema denetimi ve Self-Healing döngüsü.
* **Modül 3 (Ön Yüz & Arayüz):** Next.js iş zekası paneli ve Vercel canlı yayını.
