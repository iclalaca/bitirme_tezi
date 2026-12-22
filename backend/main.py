"""
main.py — KOBİ İş Zekası: FastAPI Backend
==========================================
Modüller:
  A) Auth      : register / login / logout / me
  B) DB Upload : .db / .xlsx / .xls / .csv → SQLite + şema introspection
  C) History   : Kullanıcı bazlı sorgu geçmişi (sunucu taraflı)
  D) Query     : Text-to-SQL (Gemini) + Self-Healing döngüsü
"""

import gc
import hashlib
import json
import os
import re
import secrets
import shutil
import sqlite3
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
load_dotenv()

import uvicorn
from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    UploadFile,
)
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

# ---------------------------------------------------------------------------
# Opsiyonel bağımlılıklar (pandas / google-genai yoksa graceful degrade)
# ---------------------------------------------------------------------------
try:
    import pandas as pd
    PANDAS_OK = True
except ImportError:
    PANDAS_OK = False

try:
    from google import genai as _genai_module
    from google.genai import types
    _genai_types = types
    GEMINI_OK = True
except ImportError:
    GEMINI_OK = False
    types = None
    _genai_types = None

# ---------------------------------------------------------------------------
# Konfigürasyon
# ---------------------------------------------------------------------------
_BACKEND_DIR = Path(__file__).resolve().parent
if os.environ.get("VERCEL"):
    DATA_DIR  = Path("/tmp/kobi_user_data")
    AUTH_FILE = Path("/tmp/kobi_auth.json")
else:
    DATA_DIR  = _BACKEND_DIR / "user_data"   # kullanıcı DB dizinleri
    AUTH_FILE = _BACKEND_DIR / "auth.json"   # kullanıcı + oturum verisi
GEMINI_MODEL = "gemini-3.6-flash"
GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.7-flash",
]
MAX_RETRIES = 1                   # Self-Healing döngüsü

# Ortam değişkeninden API anahtarı al (yoksa /api/query devre dışı)
_GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
# Yeni SDK: istemci nesnesi (lazy, her sorgu için oluşturulur)
_gemini_client: "object | None" = None

def _get_gemini_client():
    """Thread-safe Gemini istemcisi döndürür (google-genai SDK)."""
    global _gemini_client
    if _gemini_client is None and GEMINI_OK and _GEMINI_API_KEY:
        _gemini_client = _genai_module.Client(api_key=_GEMINI_API_KEY)
    return _gemini_client


def _build_gen_config(include_thinking: bool = True):
    """Düşünme kapalı, SDK sürümüyle uyumlu hızlı fallback için güvenli zaman aşımı (20 sn = 20000 ms) yapılandırması."""
    kwargs = {"temperature": 0.1}
    if include_thinking and hasattr(types, "ThinkingConfig"):
        kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
    if hasattr(types, "HttpOptions"):
        http_kwargs = {"timeout": 20_000}  # google-genai HttpOptions.timeout milisaniye cinsindendir
        if hasattr(types, "HttpRetryOptions"):
            # Tek deneme: 429/503/504 durumunda SDK retry'ında beklemeden anında sıradaki modele geç
            http_kwargs["retry_options"] = types.HttpRetryOptions(attempts=1)
        kwargs["http_options"] = types.HttpOptions(**http_kwargs)
    return types.GenerateContentConfig(**kwargs)


def _generate_content_with_fallback(client, contents: str, config=None):
    """Birincil model 429/503/504/404/timeout hatası verirse beklemeden alternatif modellere geçer."""
    models_to_try = [GEMINI_MODEL] + [m for m in GEMINI_FALLBACK_MODELS if m != GEMINI_MODEL]
    last_exc = None
    for idx, model_name in enumerate(models_to_try):
        # *-lite modeller thinking_config desteklemeyebilir; onlar için thinking_config olmadan config üret
        if config is None or "lite" in model_name:
            model_cfg = _build_gen_config(include_thinking="lite" not in model_name)
        else:
            model_cfg = config
        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=model_cfg,
            )
        except Exception as exc:
            last_exc = exc
            err_lower = str(exc).lower()
            err_code = getattr(exc, "code", None)
            is_retryable_on_next_model = err_code in (400, 404, 429, 500, 503, 504) or any(
                token in err_lower
                for token in (
                    "429",
                    "resource_exhausted",
                    "quota",
                    "504",
                    "deadline_exceeded",
                    "503",
                    "unavailable",
                    "500",
                    "404",
                    "not_found",
                    "400",
                    "invalid_argument",
                    "timed out",
                    "timeout",
                )
            )
            if not is_retryable_on_next_model or idx == len(models_to_try) - 1:
                raise
    raise last_exc

# ---------------------------------------------------------------------------
# Thread-safe kilit (re-entrant: load_auth/save_auth ile iç içe çağrılarda deadlock önler)
# ---------------------------------------------------------------------------
_lock = threading.RLock()

# ---------------------------------------------------------------------------
# FastAPI uygulaması
# ---------------------------------------------------------------------------
app = FastAPI(title="KOBİ İş Zekası API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://iclalacabitirmetezi.vercel.app"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------
@app.on_event("startup")
async def startup():
    if os.environ.get("VERCEL"):
        bundled_auth = _BACKEND_DIR / "auth.json"
        if not AUTH_FILE.exists() and bundled_auth.exists():
            try:
                auth_data = json.loads(bundled_auth.read_text(encoding="utf-8"))
                users = auth_data.get("users", {})
                for uid, u in users.items():
                    u["databases"] = []
                    u.pop("deleted_databases", None)
                AUTH_FILE.write_text(
                    json.dumps(
                        {"users": users, "sessions": {}},
                        ensure_ascii=False,
                        indent=2,
                    ),
                    encoding="utf-8",
                )
            except Exception:
                pass

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not AUTH_FILE.exists():
        AUTH_FILE.write_text(
            json.dumps({"users": {}, "sessions": {}}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


# ===========================================================================
# YARDIMCI FONKSİYONLAR
# ===========================================================================

# ── auth.json I/O ──────────────────────────────────────────────────────────

def load_auth() -> dict:
    with _lock:
        return json.loads(AUTH_FILE.read_text(encoding="utf-8"))


def save_auth(data: dict) -> None:
    with _lock:
        AUTH_FILE.write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
        )


# ── Şifreleme ──────────────────────────────────────────────────────────────

def _hash_password(salt: str, password: str) -> str:
    return hashlib.sha256((salt + password).encode()).hexdigest()


# ── Zaman ──────────────────────────────────────────────────────────────────

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _expires_iso(days: int = 30) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


# ── Oturum ─────────────────────────────────────────────────────────────────

def _create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    data = load_auth()
    now = datetime.now(timezone.utc)
    # Süresi dolmuş oturumları temizle
    data["sessions"] = {
        t: s
        for t, s in data["sessions"].items()
        if datetime.fromisoformat(s["expires_at"]) > now
    }
    data["sessions"][token] = {
        "user_id": user_id,
        "expires_at": _expires_iso(30),
    }
    save_auth(data)
    return token


def get_user_from_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    data = load_auth()
    session = data["sessions"].get(token)
    if not session:
        return None
    if datetime.now(timezone.utc) > datetime.fromisoformat(session["expires_at"]):
        return None
    return data["users"].get(session["user_id"])


def _require_user(authorization: Optional[str] = Header(default=None)) -> dict:
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    user = get_user_from_token(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Geçersiz veya süresi dolmuş oturum.")
    return user


# ── Şema Introspection ─────────────────────────────────────────────────────

def _read_schema(db_path: Path) -> list[dict]:
    """
    SQLite veritabanındaki tüm tabloları ve sütunlarını okur.
    Dönen format:
      [{"table": "Musteriler", "columns": [{"name": "MusteriID", "type": "INTEGER"}, ...]}, ...]
    """
    if not db_path.exists():
        return []
    try:
        conn = sqlite3.connect(str(db_path))
        cur = conn.cursor()
        tables = cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        ).fetchall()
        schema = []
        for (table_name,) in tables:
            cols = cur.execute(f"PRAGMA table_info(\"{table_name}\")").fetchall()
            schema.append({
                "table": table_name,
                "columns": [{"name": c[1], "type": c[2]} for c in cols],
            })
        conn.close()
        return schema
    except Exception:
        return []


def _schema_to_text(schema: list[dict]) -> str:
    """Şemayı LLM prompt'una eklenecek MCP şema ve iş kuralı bağlamı formatına çevirir."""
    lines = []
    table_cols: dict[str, set[str]] = {}
    for t in schema:
        col_defs = ", ".join(f"{c['name']} {c['type']}" for c in t["columns"])
        lines.append(f"CREATE TABLE {t['table']} ({col_defs});")
        table_cols[t["table"]] = {c["name"] for c in t["columns"]}

    business_notes = []
    if "Siparisler" in table_cols and "Durum" in table_cols["Siparisler"]:
        business_notes.append(
            "-- [Siparisler] İş Kuralı: Ciro, satış tutarı, sipariş adedi ve müşteri harcaması hesaplanırken "
            "aksi belirtilmedikçe iptal edilen siparişleri hariç tut (Siparisler.Durum != 'İptal')."
        )
    if "Urunler" in table_cols and "AktifMi" in table_cols["Urunler"]:
        business_notes.append(
            "-- [Urunler] İş Kuralı: Ürün listeleme, sayma ve stok analizlerinde "
            "aksi belirtilmedikçe yalnızca aktif ürünleri getir (Urunler.AktifMi = 1)."
        )
    if business_notes:
        lines.append("")
        lines.extend(business_notes)

    return "\n".join(lines)


# ── Dinamik Hızlı Sorgu Üretimi ve SQL Doğrulama ──────────────────────────

_QUICK_COLORS = ("blue", "emerald", "violet", "amber", "rose")


def _quote_ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _validate_quick_suggestion_sql(db_path: Path, sql: str) -> bool:
    """Üretilen hızlı sorgu SQL'inin salt-okunur, çalışabilir ve en az 1 anlamlı satır döndürdüğünü doğrular."""
    cleaned = (sql or "").strip()
    if not cleaned:
        return False
    upper_start = cleaned.lstrip("(").upper()
    if not (upper_start.startswith("SELECT") or upper_start.startswith("WITH")):
        return False
    if not _is_safe_sql(cleaned):
        return False
    try:
        _, rows = _run_sql(db_path, cleaned)
        if not rows:
            return False
        if len(rows) == 1 and all(v is None for v in rows[0]):
            return False
        return True
    except sqlite3.Error:
        return False


def _get_table_row_count(db_path: Path, table_name: str) -> int:
    """Tablodaki satır sayısını döndürür; hata durumunda 0 döner."""
    try:
        _, rows = _run_sql(db_path, f"SELECT COUNT(*) FROM {_quote_ident(table_name)}")
        return int(rows[0][0] or 0) if rows else 0
    except (sqlite3.Error, ValueError, TypeError):
        return 0


def _get_numeric_stats(db_path: Path, table_name: str, col_name: str) -> Optional[tuple[float, float, float]]:
    """Sayısal sütun için (min, max, avg) değerlerini döndürür."""
    qt = _quote_ident(table_name)
    qc = _quote_ident(col_name)
    try:
        _, rows = _run_sql(
            db_path,
            f"SELECT MIN({qc}), MAX({qc}), AVG({qc}) FROM {qt} WHERE {qc} IS NOT NULL",
        )
        if rows and rows[0][0] is not None and rows[0][1] is not None:
            return float(rows[0][0]), float(rows[0][1]), float(rows[0][2])
    except (sqlite3.Error, ValueError, TypeError):
        pass
    return None


def _classify_table_columns(db_path: Path, table_info: dict) -> dict:
    """Tablo sütunlarını id, bool, date, numeric, text olarak sınıflandırır."""
    table_name = table_info["table"]
    cols = table_info.get("columns", [])
    sample_row: dict[str, object] = {}
    try:
        c_names, s_rows = _run_sql(db_path, f"SELECT * FROM {_quote_ident(table_name)} LIMIT 1")
        if s_rows:
            sample_row = dict(zip(c_names, s_rows[0]))
    except sqlite3.Error:
        pass

    id_cols, bool_cols, date_cols, num_cols, text_cols = [], [], [], [], []
    for col in cols:
        cname = col["name"]
        ctype = (col.get("type") or "").upper()
        clower = cname.lower()

        is_id = (
            clower == "id"
            or clower.endswith("_id")
            or (len(cname) > 2 and cname.endswith("ID"))
            or (len(clower) > 2 and clower.endswith("id") and "INT" in ctype)
        )
        is_bool = (
            clower in {"aktif", "aktifmi", "is_active", "isactive", "silindimi", "onaylimi"}
            or cname.endswith(("Mi", "Mu", "Mı", "Mü"))
        )
        is_date = (
            "DATE" in ctype
            or "TIME" in ctype
            or any(k in clower for k in ("tarih", "date", "zaman", "created", "updated"))
        )
        sample_val = sample_row.get(cname)
        is_num = (
            any(k in ctype for k in ("INT", "REAL", "FLOAT", "NUM", "DEC", "DOUBLE"))
            or isinstance(sample_val, (int, float))
        )

        if is_id:
            id_cols.append(cname)
        elif is_bool:
            bool_cols.append(cname)
        elif is_date:
            date_cols.append(cname)
        elif is_num:
            num_cols.append(cname)
        else:
            text_cols.append(cname)

    return {
        "table": table_name,
        "id_cols": id_cols,
        "bool_cols": bool_cols,
        "date_cols": date_cols,
        "num_cols": num_cols,
        "text_cols": text_cols,
        "all_cols": [c["name"] for c in cols],
    }


def _collect_categorical_distinct_values(
    db_path: Path, schema: list[dict], max_distinct: int = 25
) -> dict[str, dict[str, list[str]]]:
    """
    Her tablodaki kategorik/metin (ve durum/boolean) sütunların veritabanındaki
    gerçek SELECT DISTINCT değerlerini analiz eder.
    """
    distinct_map: dict[str, dict[str, list[str]]] = {}
    if not db_path.exists() or not schema:
        return distinct_map

    for table_info in schema:
        table_name = table_info.get("table", "")
        if not table_name:
            continue
        classified = _classify_table_columns(db_path, table_info)
        candidate_cols: list[str] = []
        seen_cols: set[str] = set()
        for col in classified["text_cols"] + classified["bool_cols"]:
            if col not in seen_cols:
                candidate_cols.append(col)
                seen_cols.add(col)

        qt = _quote_ident(table_name)
        table_distinct: dict[str, list[str]] = {}
        for col in candidate_cols:
            qc = _quote_ident(col)
            try:
                _, rows = _run_sql(
                    db_path,
                    f"SELECT DISTINCT CAST({qc} AS TEXT) FROM {qt} "
                    f"WHERE {qc} IS NOT NULL AND TRIM(CAST({qc} AS TEXT)) != '' "
                    f"ORDER BY 1 LIMIT {max_distinct + 1}",
                )
                vals = [str(r[0]) for r in rows if r and r[0] is not None]
                if 1 <= len(vals) <= max_distinct:
                    table_distinct[col] = vals
            except sqlite3.Error:
                continue

        if table_distinct:
            distinct_map[table_name] = table_distinct

    return distinct_map


def _format_distinct_values_context(
    distinct_map: dict[str, dict[str, list[str]]]
) -> str:
    """SELECT DISTINCT analiz sonucunu LLM prompt'u için okunabilir bağlam metnine çevirir."""
    if not distinct_map:
        return ""
    lines = ["Veritabanındaki Kategorik/Metin Sütunların Gerçek Değerleri (SELECT DISTINCT):"]
    for table_name, cols in distinct_map.items():
        for col_name, vals in cols.items():
            formatted_vals = ", ".join(repr(v) for v in vals)
            lines.append(f"- {table_name}.{col_name}: [{formatted_vals}]")
    return "\n".join(lines)


def _validate_quick_suggestion_consistency(
    sql: str,
    label: str,
    description: str,
    distinct_map: dict[str, dict[str, list[str]]],
) -> bool:
    """
    Hızlı sorgu başlığı/açıklaması ile üretilen SQL filtre mantığının birebir örtüşmesini doğrular.
    Örn: 'Bekleyen Siparişler' başlığı için `Durum != 'İptal'` gibi teslim edilenleri de getiren
    negatif filtre tuzaklarını ve veritabanında geçmeyen uydurma kategori değerlerini reddeder.
    """
    text_tr = f"{label} {description}".lower()
    sql_upper = sql.upper()

    # 1. Pozitif durum isteyen başlıklarda negatif filtre (!=, <>, NOT IN) tuzağını engelle
    positive_state_keywords = (
        "bekleyen", "beklemede", "hazırlanan", "hazirlanan", "kargoda",
        "teslim edilen", "teslim", "onaylı", "onayli", "iptal edilen",
        "tamamlanan", "pending", "shipped", "delivered", "cancelled",
    )
    exclusion_keywords = (
        "hariç", "haric", "dışında", "disinda", "olmayan", "olmadan", "edilmeyen",
    )
    asks_positive_state = any(kw in text_tr for kw in positive_state_keywords)
    asks_exclusion = any(kw in text_tr for kw in exclusion_keywords)
    if asks_positive_state and not asks_exclusion:
        if "!=" in sql or "<>" in sql or " NOT IN " in sql_upper:
            return False

    # 2. Kategorik sütunlar için SQL'deki '=' veya 'IN (...)' sabit değerlerinin gerçekte var olduğunu doğrula
    col_valid_values: dict[str, set[str]] = {}
    for cols in distinct_map.values():
        for col_name, vals in cols.items():
            col_valid_values.setdefault(col_name.lower(), set()).update(v.lower() for v in vals)

    if col_valid_values:
        # col = 'val' veya t.col = 'val'
        eq_matches = re.findall(
            r'(?:\b\w+\.)?"?([A-Za-z_ğüşıöçĞÜŞİÖÇ0-9]+)"?\s*=\s*\'([^\']*)\'',
            sql,
        )
        for col_raw, val_raw in eq_matches:
            valid = col_valid_values.get(col_raw.lower())
            if valid is not None and val_raw.lower() not in valid:
                return False

        # col IN ('v1', 'v2')
        in_matches = re.findall(
            r'(?:\b\w+\.)?"?([A-Za-z_ğüşıöçĞÜŞİÖÇ0-9]+)"?\s+IN\s*\(([^)]+)\)',
            sql,
            flags=re.IGNORECASE,
        )
        for col_raw, list_body in in_matches:
            valid = col_valid_values.get(col_raw.lower())
            if valid is not None:
                literals = re.findall(r"'([^']*)'", list_body)
                if literals and any(lit.lower() not in valid for lit in literals):
                    return False

    return True


def _build_deterministic_quick_suggestions(db_path: Path, schema: list[dict]) -> list[dict]:
    """Herhangi bir SQLite şeması için kategorize, SQLite üzerinde doğrulanmış hızlı sorgular üretir."""
    if not schema or not db_path.exists():
        return []

    distinct_map = _collect_categorical_distinct_values(db_path, schema)
    table_names = {t.get("table", "") for t in schema}
    candidates: list[dict] = []

    # KOBİ satış şeması algılanırsa zengin iş zekası sorgularını önceliklendir
    if {"Siparisler", "Urunler", "Musteriler", "SiparisDetay"}.issubset(table_names):
        candidates.extend([
            {
                "id": "qs-top-products",
                "category": "Performans",
                "icon": "🏆",
                "label": "En çok satan 5 ürün",
                "description": "Adet ve ciro bazında en yüksek satış yapan ürünler",
                "color": "blue",
                "sql": (
                    "SELECT u.UrunAdi, SUM(sd.Adet) AS ToplamSatisAdedi, "
                    "ROUND(SUM(sd.SatirToplami), 2) AS ToplamCiro "
                    "FROM SiparisDetay sd "
                    "JOIN Urunler u ON sd.UrunID = u.UrunID "
                    "GROUP BY u.UrunID, u.UrunAdi "
                    "ORDER BY ToplamSatisAdedi DESC LIMIT 5"
                ),
            },
            {
                "id": "qs-low-stock",
                "category": "Kritik Durum",
                "icon": "⚠️",
                "label": "Stoğu kritik ürünler",
                "description": "20 adetten az stok kalan aktif ürünlerin listesi",
                "color": "amber",
                "sql": (
                    "SELECT UrunAdi, StokMiktari, Marka, BirimFiyat "
                    "FROM Urunler "
                    "WHERE StokMiktari < 20 AND AktifMi = 1 "
                    "ORDER BY StokMiktari ASC"
                ),
            },
            {
                "id": "qs-monthly-trend",
                "category": "Trend & Dağılım",
                "icon": "📈",
                "label": "Aylık ciro ve sipariş trendi",
                "description": "Aylara göre sipariş sayısı ve toplam ciro gelişimi",
                "color": "emerald",
                "sql": (
                    "SELECT strftime('%Y-%m', SiparisTarihi) AS Ay, "
                    "COUNT(*) AS SiparisSayisi, "
                    "ROUND(SUM(ToplamTutar), 2) AS ToplamCiro "
                    "FROM Siparisler "
                    "WHERE Durum != 'İptal' "
                    "GROUP BY Ay ORDER BY Ay ASC"
                ),
            },
            {
                "id": "qs-regional-sales",
                "category": "Genel Özet",
                "icon": "🗺️",
                "label": "Bölge bazlı satış dağılımı",
                "description": "Bölgelere göre toplam sipariş ve ciro karşılaştırması",
                "color": "violet",
                "sql": (
                    "SELECT m.Bolge, COUNT(s.SiparisID) AS SiparisSayisi, "
                    "ROUND(SUM(s.ToplamTutar), 2) AS ToplamCiro "
                    "FROM Siparisler s "
                    "JOIN Musteriler m ON s.MusteriID = m.MusteriID "
                    "WHERE s.Durum != 'İptal' "
                    "GROUP BY m.Bolge ORDER BY ToplamCiro DESC"
                ),
            },
            {
                "id": "qs-cancel-cities",
                "category": "Detaylı Analiz",
                "icon": "❌",
                "label": "İptal oranı en yüksek şehirler",
                "description": "Şehir bazında iptal sayısı ve iptal oranı analizi",
                "color": "rose",
                "sql": (
                    "SELECT m.Sehir, COUNT(*) AS ToplamSiparis, "
                    "SUM(CASE WHEN s.Durum = 'İptal' THEN 1 ELSE 0 END) AS IptalSayisi, "
                    "ROUND(100.0 * SUM(CASE WHEN s.Durum = 'İptal' THEN 1 ELSE 0 END) / COUNT(*), 2) AS IptalOraniYuzde "
                    "FROM Siparisler s "
                    "JOIN Musteriler m ON s.MusteriID = m.MusteriID "
                    "GROUP BY m.Sehir HAVING COUNT(*) > 0 "
                    "ORDER BY IptalOraniYuzde DESC, IptalSayisi DESC LIMIT 10"
                ),
            },
            {
                "id": "qs-low-stock-adaptive",
                "category": "Kritik Durum",
                "icon": "⚠️",
                "label": "En düşük stoklu 10 ürün",
                "description": "Stok miktarı en düşük ürünlerin mevcut durum listesi",
                "color": "amber",
                "sql": (
                    "SELECT UrunAdi, StokMiktari, Marka, BirimFiyat "
                    "FROM Urunler "
                    "ORDER BY StokMiktari ASC LIMIT 10"
                ),
            },
        ])

    # Genel amaçlı şema analizi (CSV, Excel, özel .sql/.db ve KOBİ fallback)
    non_empty_tables = [t for t in schema if _get_table_row_count(db_path, t.get("table", "")) > 0]
    if non_empty_tables:
        classified = [_classify_table_columns(db_path, t) for t in non_empty_tables]
        # En zengin tabloyu ana tablo seç
        classified.sort(
            key=lambda c: (len(c["num_cols"]) * 3 + len(c["text_cols"]) * 2 + len(c["date_cols"]) * 2),
            reverse=True,
        )
        primary = classified[0]
        qt = _quote_ident(primary["table"])
        num_cols = primary["num_cols"]
        text_cols = primary["text_cols"]
        date_cols = primary["date_cols"]

        # 1. Genel Özet
        if text_cols and num_cols:
            tc, nc = _quote_ident(text_cols[0]), _quote_ident(num_cols[0])
            candidates.append({
                "id": "qs-summary",
                "category": "Genel Özet",
                "icon": "📊",
                "label": f"{text_cols[0]} bazlı {num_cols[0]} özeti",
                "description": f"{primary['table']} tablosunda {text_cols[0]} kırılımında toplam dağılım",
                "color": "blue",
                "sql": (
                    f"SELECT {tc}, COUNT(*) AS KayitSayisi, ROUND(SUM({nc}), 2) AS Toplam_{_quote_ident(num_cols[0]).strip('\"')} "
                    f"FROM {qt} WHERE {tc} IS NOT NULL GROUP BY {tc} ORDER BY 3 DESC LIMIT 10"
                ),
            })
        elif num_cols:
            nc = _quote_ident(num_cols[0])
            candidates.append({
                "id": "qs-summary",
                "category": "Genel Özet",
                "icon": "📊",
                "label": f"{primary['table']} genel istatistikleri",
                "description": f"Toplam kayıt, ortalama, minimum ve maksimum {num_cols[0]} değerleri",
                "color": "blue",
                "sql": (
                    f"SELECT COUNT(*) AS ToplamKayit, ROUND(SUM({nc}), 2) AS Toplam, "
                    f"ROUND(AVG({nc}), 2) AS Ortalama, MIN({nc}) AS EnDusuk, MAX({nc}) AS EnYuksek FROM {qt}"
                ),
            })
        else:
            candidates.append({
                "id": "qs-summary",
                "category": "Genel Özet",
                "icon": "📊",
                "label": f"{primary['table']} ilk 20 kayıt",
                "description": f"{primary['table']} tablosundaki verilerin genel görünümü",
                "color": "blue",
                "sql": f"SELECT * FROM {qt} LIMIT 20",
            })

        # 2. Trend & Dağılım
        if date_cols and num_cols:
            dc, nc = _quote_ident(date_cols[0]), _quote_ident(num_cols[0])
            candidates.append({
                "id": "qs-trend",
                "category": "Trend & Dağılım",
                "icon": "📈",
                "label": f"{date_cols[0]} bazlı {num_cols[0]} trendi",
                "description": f"Zaman içinde {num_cols[0]} ve kayıt sayısı değişimi",
                "color": "emerald",
                "sql": (
                    f"SELECT SUBSTR(CAST({dc} AS TEXT), 1, 10) AS Tarih, COUNT(*) AS KayitSayisi, "
                    f"ROUND(SUM({nc}), 2) AS Toplam FROM {qt} WHERE {dc} IS NOT NULL "
                    f"GROUP BY Tarih ORDER BY Tarih ASC LIMIT 20"
                ),
            })
        elif len(text_cols) >= 2 and num_cols:
            tc2, nc = _quote_ident(text_cols[1]), _quote_ident(num_cols[0])
            candidates.append({
                "id": "qs-trend",
                "category": "Trend & Dağılım",
                "icon": "📈",
                "label": f"{text_cols[1]} kırılımında ortalama {num_cols[0]}",
                "description": f"{text_cols[1]} gruplarına göre ortalama ve kayıt dağılımı",
                "color": "emerald",
                "sql": (
                    f"SELECT {tc2}, COUNT(*) AS KayitSayisi, ROUND(AVG({nc}), 2) AS Ortalama "
                    f"FROM {qt} WHERE {tc2} IS NOT NULL GROUP BY {tc2} ORDER BY Ortalama DESC LIMIT 10"
                ),
            })
        elif text_cols:
            tc = _quote_ident(text_cols[0])
            candidates.append({
                "id": "qs-trend",
                "category": "Trend & Dağılım",
                "icon": "📈",
                "label": f"{text_cols[0]} frekans dağılımı",
                "description": f"En sık tekrar eden {text_cols[0]} değerleri",
                "color": "emerald",
                "sql": (
                    f"SELECT {tc}, COUNT(*) AS KayitSayisi FROM {qt} "
                    f"WHERE {tc} IS NOT NULL GROUP BY {tc} ORDER BY KayitSayisi DESC LIMIT 10"
                ),
            })

        # 3. Detaylı Analiz
        if num_cols:
            nc = _quote_ident(num_cols[0])
            select_cols = [_quote_ident(c) for c in (text_cols[:2] + num_cols[:2])][:4]
            if not select_cols:
                select_cols = ["*"]
            candidates.append({
                "id": "qs-top",
                "category": "Detaylı Analiz",
                "icon": "🏆",
                "label": f"En yüksek {num_cols[0]} değerine sahip 10 kayıt",
                "description": f"{num_cols[0]} sütununa göre en yüksek performanslı kayıtlar",
                "color": "violet",
                "sql": f"SELECT {', '.join(select_cols)} FROM {qt} WHERE {nc} IS NOT NULL ORDER BY {nc} DESC LIMIT 10",
            })

            # 4. Kritik / Düşük Değerler
            candidates.append({
                "id": "qs-low",
                "category": "Kritik Durum",
                "icon": "⚠️",
                "label": f"En düşük {num_cols[0]} değerine sahip 10 kayıt",
                "description": f"Dikkat gerektiren düşük {num_cols[0]} değerlerinin listesi",
                "color": "amber",
                "sql": f"SELECT {', '.join(select_cols)} FROM {qt} WHERE {nc} IS NOT NULL ORDER BY {nc} ASC LIMIT 10",
            })

        # 5. İkinci tablo veya ek metrik analizi
        if len(classified) > 1:
            sec = classified[1]
            sqt = _quote_ident(sec["table"])
            if sec["text_cols"] and sec["num_cols"]:
                stc, snc = _quote_ident(sec["text_cols"][0]), _quote_ident(sec["num_cols"][0])
                sec_sql = (
                    f"SELECT {stc}, COUNT(*) AS KayitSayisi, ROUND(SUM({snc}), 2) AS Toplam "
                    f"FROM {sqt} WHERE {stc} IS NOT NULL GROUP BY {stc} ORDER BY Toplam DESC LIMIT 10"
                )
            else:
                sec_sql = f"SELECT * FROM {sqt} LIMIT 15"
            candidates.append({
                "id": "qs-secondary",
                "category": "Karşılaştırma",
                "icon": "🔍",
                "label": f"{sec['table']} tablosu özeti",
                "description": f"{sec['table']} tablosundaki temel kayıtların analizi",
                "color": "rose",
                "sql": sec_sql,
            })
        elif len(num_cols) >= 2 and text_cols:
            tc, nc2 = _quote_ident(text_cols[0]), _quote_ident(num_cols[1])
            candidates.append({
                "id": "qs-alt-metric",
                "category": "Karşılaştırma",
                "icon": "🔍",
                "label": f"{text_cols[0]} bazlı {num_cols[1]} analizi",
                "description": f"{text_cols[0]} kategorilerine göre {num_cols[1]} karşılaştırması",
                "color": "rose",
                "sql": (
                    f"SELECT {tc}, ROUND(SUM({nc2}), 2) AS Toplam, ROUND(AVG({nc2}), 2) AS Ortalama "
                    f"FROM {qt} WHERE {tc} IS NOT NULL GROUP BY {tc} ORDER BY Toplam DESC LIMIT 10"
                ),
            })

        # 6. Gerçek değer aralığına (MIN/MAX/AVG) göre adaptif eşik ve güvenli fallback sorgular
        if num_cols:
            stats = _get_numeric_stats(db_path, primary["table"], num_cols[0])
            if stats is not None:
                min_v, max_v, avg_v = stats
                nc = _quote_ident(num_cols[0])
                select_cols = [_quote_ident(c) for c in (text_cols[:2] + num_cols[:2])][:4] or ["*"]
                if min_v < max_v:
                    candidates.append({
                        "id": "qs-below-avg",
                        "category": "Kritik Durum",
                        "icon": "📉",
                        "label": f"Ortalama altı {num_cols[0]} kayıtları",
                        "description": f"Mevcut aralığa ({round(min_v, 2)} - {round(max_v, 2)}) göre ortalamanın ({round(avg_v, 2)}) altındaki kayıtlar",
                        "color": "amber",
                        "sql": (
                            f"SELECT {', '.join(select_cols)} FROM {qt} "
                            f"WHERE {nc} IS NOT NULL AND {nc} <= {round(avg_v, 4)} "
                            f"ORDER BY {nc} ASC LIMIT 10"
                        ),
                    })

        candidates.append({
            "id": "qs-sample-rows",
            "category": "Genel Özet",
            "icon": "📋",
            "label": f"{primary['table']} örnek kayıtları",
            "description": f"{primary['table']} tablosundan ilk 20 satır",
            "color": "blue",
            "sql": f"SELECT * FROM {qt} LIMIT 20",
        })

    validated: list[dict] = []
    seen_sql: set[str] = set()
    for item in candidates:
        sql = item.get("sql", "").strip()
        if sql in seen_sql:
            continue
        if _validate_quick_suggestion_sql(db_path, sql) and _validate_quick_suggestion_consistency(
            sql, item.get("label", ""), item.get("description", ""), distinct_map
        ):
            seen_sql.add(sql)
            validated.append(item)
        if len(validated) >= 5:
            break

    return validated


def _generate_quick_suggestions(db_path: Path, schema: list[dict]) -> list[dict]:
    """
    Veritabanı şemasına özel, kategorize edilmiş hızlı sorgu kartları ve doğrulanmış SQL üretir.
    Gemini erişilebilirse şemaya özel akıllı sorular üretir; başarısız/eksik kalırsa deterministik
    şema analizöründen gelen doğrulanmış sorgularla tamamlar.
    """
    if not schema or not db_path.exists():
        return []

    distinct_map = _collect_categorical_distinct_values(db_path, schema)
    distinct_context = _format_distinct_values_context(distinct_map)

    validated: list[dict] = []
    seen_sql: set[str] = set()

    if GEMINI_OK and _GEMINI_API_KEY:
        try:
            client = _get_gemini_client()
            schema_text = _schema_to_text(schema)
            distinct_block = f"\n\n{distinct_context}" if distinct_context else ""
            prompt = (
                "Sen bir iş zekası (BI) ve SQLite uzmanısın. Aşağıdaki veritabanı şeması ve gerçek sütun değerleri için "
                "farklı analiz kategorilerinde 5 adet hızlı sorgu kartı ve her biri için çalışır SQLite SELECT sorgusu üret.\n\n"
                f"Şema:\n{schema_text}{distinct_block}\n\n"
                "Kurallar:\n"
                "- Sadece geçerli bir JSON dizisi (array) döndür, markdown veya açıklama yazma.\n"
                "- Her eleman şu alanlara sahip olmalı: "
                "\"id\" (kısa slug), \"category\" (ör: \"Genel Özet\", \"Trend & Dağılım\", \"Detaylı Analiz\", \"Performans\", \"Kritik Durum\"), "
                "\"icon\" (tek emoji), \"label\" (Türkçe kısa soru başlığı, max 45 karakter), "
                "\"description\" (Türkçe kısa açıklama, max 75 karakter), "
                "\"color\" (sırayla: blue, emerald, violet, amber, rose), "
                "\"sql\" (yalnızca SELECT ile başlayan geçerli SQLite sorgusu, LIMIT ekle).\n"
                "- Tablo ve sütun adlarını şemadaki birebir adlarıyla (gerekirse çift tırnak içinde) kullan.\n"
                "- Kategorik/metin sütunlarında filtreleme yaparken YALNIZCA yukarıdaki SELECT DISTINCT listesindeki gerçek değerleri kullan; asla veritabanında geçmeyen değer uydurma.\n"
                "- Kartın 'label' ve 'description' alanı ile 'sql' sorgusunun filtre/iş mantığı BİREBİR aynı olmalıdır. "
                "Örneğin başlık 'Bekleyen Siparişler' diyorsa gerçekte bekleyen/hazırlanan değerleri (ör. IN ('Bekliyor', 'Hazırlanıyor')) filtrele; "
                "asla 'Durum != İptal' gibi teslim edilen kayıtları da getiren yanlış negatif filtreler yazma.\n"
                "- Sorgular mutlaka veritabanındaki mevcut verilerden en az 1 satır sonuç döndürmelidir; "
                "rastgele tarih aralığı veya veri aralığı dışında kalan sabit eşik değerler (WHERE ... < ... gibi) kullanma."
            )
            resp = _generate_content_with_fallback(client, prompt, _build_gen_config())
            raw = (getattr(resp, "text", None) or "").strip()
            raw = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.IGNORECASE)
            raw = re.sub(r"\s*```$", "", raw).strip()
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                for idx, item in enumerate(parsed):
                    if not isinstance(item, dict):
                        continue
                    sql = str(item.get("sql") or "").strip()
                    label = str(item.get("label") or "").strip()
                    description = str(item.get("description") or label).strip()
                    if not sql or not label or sql in seen_sql:
                        continue
                    if not _validate_quick_suggestion_sql(db_path, sql):
                        continue
                    if not _validate_quick_suggestion_consistency(sql, label, description, distinct_map):
                        continue
                    color = str(item.get("color") or _QUICK_COLORS[idx % len(_QUICK_COLORS)]).lower()
                    if color not in _QUICK_COLORS:
                        color = _QUICK_COLORS[idx % len(_QUICK_COLORS)]
                    seen_sql.add(sql)
                    validated.append({
                        "id": str(item.get("id") or f"qs-{idx + 1}"),
                        "category": str(item.get("category") or "Genel Özet"),
                        "icon": str(item.get("icon") or "📊"),
                        "label": label,
                        "description": description,
                        "color": color,
                        "sql": sql,
                    })
                    if len(validated) >= 5:
                        break
        except Exception:
            pass

    if len(validated) < 5:
        fallback_items = _build_deterministic_quick_suggestions(db_path, schema)
        for item in fallback_items:
            if item["sql"] in seen_sql:
                continue
            seen_sql.add(item["sql"])
            validated.append(item)
            if len(validated) >= 5:
                break

    return validated


# ── SQL / Excel / CSV → SQLite dönüştürücü ────────────────────────────────

def _replace_outside_single_quotes(sql: str, replacer) -> str:
    """Tek tırnaklı string literalleri dışındaki SQL parçalarına dönüşüm uygular."""
    parts = []
    i = 0
    n = len(sql)
    buf = []
    in_sq = False
    while i < n:
        ch = sql[i]
        if not in_sq:
            if ch == "'":
                if buf:
                    parts.append(replacer("".join(buf)))
                    buf = []
                in_sq = True
                buf.append(ch)
            else:
                buf.append(ch)
        else:
            buf.append(ch)
            if ch == "\\" and i + 1 < n:
                # MySQL \' kaçışını SQLite '' kaçışına çevir
                nxt = sql[i + 1]
                if nxt == "'":
                    buf.pop()
                    buf.append("''")
                    i += 1
                elif nxt == "\\":
                    buf.pop()
                    buf.append("\\")
                    i += 1
            elif ch == "'" and i + 1 < n and sql[i + 1] == "'":
                buf.append("'")
                i += 1
            elif ch == "'":
                parts.append("".join(buf))
                buf = []
                in_sq = False
        i += 1
    if buf:
        parts.append("".join(buf) if in_sq else replacer("".join(buf)))
    return "".join(parts)


def _split_sql_statements(sql_text: str) -> list[str]:
    """SQL metnini string literalleri ve yorumları dikkate alarak ifadelere böler."""
    statements: list[str] = []
    buf: list[str] = []
    i = 0
    n = len(sql_text)
    in_sq = False
    in_dq = False
    in_bt = False

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""

        if not in_sq and not in_dq and not in_bt:
            # Satır yorumu: -- ...
            if ch == "-" and nxt == "-":
                while i < n and sql_text[i] != "\n":
                    i += 1
                continue
            # MySQL # yorumu
            if ch == "#":
                while i < n and sql_text[i] != "\n":
                    i += 1
                continue
            # Blok yorumu: /* ... */ (MySQL /*! ... */ dahil)
            if ch == "/" and nxt == "*":
                i += 2
                while i + 1 < n and not (sql_text[i] == "*" and sql_text[i + 1] == "/"):
                    i += 1
                i += 2
                continue
            if ch == "'":
                in_sq = True
                buf.append(ch)
            elif ch == '"':
                in_dq = True
                buf.append(ch)
            elif ch == "`":
                in_bt = True
                buf.append(ch)
            elif ch == ";":
                stmt = "".join(buf).strip()
                if stmt:
                    statements.append(stmt)
                buf = []
            else:
                buf.append(ch)
        else:
            buf.append(ch)
            if in_sq:
                if ch == "\\" and i + 1 < n:
                    buf.append(sql_text[i + 1])
                    i += 1
                elif ch == "'" and nxt == "'":
                    buf.append("'")
                    i += 1
                elif ch == "'":
                    in_sq = False
            elif in_dq:
                if ch == '"' and nxt == '"':
                    buf.append('"')
                    i += 1
                elif ch == '"':
                    in_dq = False
            elif in_bt:
                if ch == "`":
                    in_bt = False
        i += 1

    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


def _clean_sql_statement_for_sqlite(stmt: str) -> Optional[str]:
    """
    MySQL / PostgreSQL kaynaklı ifadeleri SQLite uyumlu hale getirir.
    Yalnızca DROP TABLE, CREATE TABLE ve INSERT ifadelerini döndürür;
    SET, USE, LOCK TABLES, CREATE DATABASE vb. ifadeleri atlar.
    """
    stripped = stmt.strip()
    if not stripped:
        return None

    upper = stripped.upper()

    # Sadece tablo oluşturma, veri ekleme ve DROP TABLE ifadelerini çalıştır
    if not (
        upper.startswith("CREATE TABLE")
        or upper.startswith("INSERT INTO")
        or upper.startswith("INSERT IGNORE INTO")
        or upper.startswith("DROP TABLE")
    ):
        return None

    def _clean_non_string(part: str) -> str:
        # Backtick → çift tırnak
        p = part.replace("`", '"')
        # PostgreSQL public. şema öneki
        p = re.sub(r'\b"?public"?\.', "", p, flags=re.IGNORECASE)
        # PostgreSQL tip cast'leri (::integer, ::text, ::timestamp vb.)
        p = re.sub(r"::[a-zA-Z_][a-zA-Z0-9_\s\[\]]*", "", p)
        return p

    cleaned = _replace_outside_single_quotes(stripped, _clean_non_string)

    if upper.startswith("DROP TABLE"):
        cleaned = re.sub(r"\s+(CASCADE|RESTRICT)\s*$", "", cleaned, flags=re.IGNORECASE)
        return cleaned

    if upper.startswith("INSERT IGNORE INTO"):
        cleaned = re.sub(r"^INSERT\s+IGNORE\s+INTO\b", "INSERT OR IGNORE INTO", cleaned, count=1, flags=re.IGNORECASE)
        return cleaned

    if upper.startswith("INSERT INTO"):
        return cleaned

    # CREATE TABLE temizliği
    # 1. Sondaki MySQL tablo seçeneklerini (ENGINE=..., CHARSET=..., AUTO_INCREMENT=..., COMMENT=...) kaldır
    last_paren = cleaned.rfind(")")
    if last_paren != -1:
        cleaned = cleaned[: last_paren + 1]

    # 2. PostgreSQL SERIAL / BIGSERIAL / SMALLSERIAL
    cleaned = re.sub(
        r"\b(?:BIG|SMALL)?SERIAL\b",
        "INTEGER",
        cleaned,
        flags=re.IGNORECASE,
    )

    # 3. MySQL AUTO_INCREMENT temizliği (PRIMARY KEY varsa INTEGER'a çevir)
    cleaned = re.sub(
        r"\b(?:BIG|MEDIUM|SMALL|TINY)?INT(?:\(\d+\))?\s+(?:UNSIGNED\s+)?(?:NOT\s+NULL\s+)?PRIMARY\s+KEY\s+AUTO_INCREMENT\b",
        "INTEGER PRIMARY KEY AUTOINCREMENT",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\bAUTO_INCREMENT(?:\s*=\s*\d+)?\b", "", cleaned, flags=re.IGNORECASE)

    # 4. MySQL / PostgreSQL sütun nitelikleri
    cleaned = re.sub(r"\bUNSIGNED\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bZEROFILL\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bCHARACTER\s+SET\s+[a-zA-Z0-9_]+\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bCOLLATE\s+[a-zA-Z0-9_]+\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bON\s+UPDATE\s+CURRENT_TIMESTAMP(?:\(\d*\))?\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bCOMMENT\s+'(?:''|[^'])*'", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bENUM\s*\([^)]*\)", "TEXT", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bUSING\s+(?:BTREE|HASH)\b", "", cleaned, flags=re.IGNORECASE)

    # 5. MySQL satır içi UNIQUE KEY / KEY / INDEX tanımları
    cleaned = re.sub(
        r",\s*UNIQUE\s+(?:KEY|INDEX)\s+(?:\"[^\"]+\"|\w+)\s*(\([^)]+\))",
        r", UNIQUE \1",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r",\s*(?:FULLTEXT\s+|SPATIAL\s+)?(?:KEY|INDEX)\s+(?:\"[^\"]+\"|\w+)\s*\([^)]+\)",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )

    return cleaned


def _convert_sql_to_sqlite(src: Path, dest: Path) -> list[dict]:
    """
    .sql dosyasını güvenli bir bellek içi SQLite veritabanında çalıştırır,
    oluşan tabloları doğrular ve dest yoluna .db dosyası olarak kaydeder.
    """
    raw_bytes = src.read_bytes()
    sql_text = None
    for enc in ("utf-8-sig", "utf-8", "latin1"):
        try:
            sql_text = raw_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if sql_text is None:
        raise HTTPException(status_code=400, detail="SQL dosyası okunamadı (geçersiz karakter kodlaması).")

    statements = _split_sql_statements(sql_text)
    mem_conn = sqlite3.connect(":memory:")
    executed_tables = 0
    last_error: Optional[str] = None

    try:
        cur = mem_conn.cursor()
        for stmt in statements:
            cleaned = _clean_sql_statement_for_sqlite(stmt)
            if not cleaned:
                continue
            try:
                cur.execute(cleaned)
                if cleaned.upper().startswith("CREATE TABLE"):
                    executed_tables += 1
            except sqlite3.Error as exc:
                last_error = str(exc)
                # CREATE TABLE başarısız olduysa anlamlı hata vermek için kaydet
                if cleaned.upper().startswith("CREATE TABLE"):
                    raise HTTPException(
                        status_code=400,
                        detail=f"SQL tablo oluşturma hatası: {exc}",
                    )
        mem_conn.commit()

        tables = cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        ).fetchall()
        if not tables:
            detail_msg = "SQL dosyasında geçerli bir CREATE TABLE ifadesi bulunamadı."
            if last_error:
                detail_msg += f" ({last_error})"
            raise HTTPException(status_code=400, detail=detail_msg)

        disk_conn = sqlite3.connect(str(dest))
        try:
            mem_conn.backup(disk_conn)
        finally:
            disk_conn.close()
    finally:
        mem_conn.close()

    return _read_schema(dest)


def _convert_to_sqlite(src: Path, dest: Path) -> list[dict]:
    """
    .sql / .xlsx / .xls / .csv dosyasını SQLite'a dönüştürür.
    Her sheet / dosya ayrı bir tablo olarak kaydedilir.
    Dönüştürülen şemayı döndürür.
    """
    ext = src.suffix.lower()
    if ext == ".sql":
        return _convert_sql_to_sqlite(src, dest)

    if not PANDAS_OK:
        raise HTTPException(
            status_code=503,
            detail="Excel/CSV dönüştürme için pandas kurulu değil. Lütfen .db veya .sql dosyası yükleyin.",
        )

    conn = sqlite3.connect(str(dest))
    try:
        if ext == ".csv":
            try:
                df = pd.read_csv(src, encoding="utf-8-sig")
            except UnicodeDecodeError:
                df = pd.read_csv(src, encoding="latin1")
            # Tablo adı: orijinal dosya adından türetilir, özel karakter temizlenir
            tbl = re.sub(r"[^\w]", "_", src.stem) or "veri"
            df.to_sql(tbl, conn, if_exists="replace", index=False)
        elif ext in (".xlsx", ".xls"):
            engine = "openpyxl" if ext == ".xlsx" else "xlrd"
            xl = pd.ExcelFile(src, engine=engine)
            for sheet in xl.sheet_names:
                df = xl.parse(sheet)
                tbl = re.sub(r"[^\w]", "_", sheet) or f"sheet_{sheet}"
                df.to_sql(tbl, conn, if_exists="replace", index=False)
        else:
            raise HTTPException(status_code=400, detail="Desteklenmeyen dosya formatı.")
    finally:
        conn.close()

    return _read_schema(dest)


# ── KOBİ Domain Uygunluk Kontrolü ──────────────────────────────────────────

_SME_WARNING_MSG = (
    "Bu veri seti KOBİ / ticari işletme süreçleriyle ilgili görünmediği için sisteme yüklenmedi. "
    "Lütfen satış, müşteri, ürün veya stok verileri içeren KOBİ odaklı bir veri seti yükleyin."
)

_TR_TRANS = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")

_SME_KEYWORDS = {
    # Türkçe KOBİ / ticari kavramlar
    "satis", "siparis", "musteri", "urun", "stok", "kategori", "odeme", "fatura",
    "gelir", "gider", "tedarik", "tedarikci", "calisan", "personel", "maas",
    "departman", "magaza", "sube", "depo", "kargo", "teslimat", "indirim",
    "iskonto", "iade", "cari", "sepet", "teklif", "sozlesme", "bayi", "marka",
    "fiyat", "tutar", "miktar", "adet", "ciro", "kar", "maliyet", "vergi", "kdv",
    "bakiye", "hesap", "tahsilat", "alacak", "borc", "cek", "senet", "pos",
    "kasa", "banka", "muhasebe", "finans", "envanter", "raf", "barkod", "sku",
    "firma", "sirket", "ticaret", "perakende", "toptan", "satinalma",
    # İngilizce KOBİ / ticari kavramlar
    "sale", "sales", "order", "orders", "customer", "customers", "client",
    "clients", "product", "products", "item", "items", "stock", "inventory",
    "category", "categories", "payment", "payments", "invoice", "invoices",
    "revenue", "income", "expense", "expenses", "supplier", "suppliers",
    "vendor", "vendors", "employee", "employees", "staff", "salary", "payroll",
    "store", "branch", "warehouse", "shipping", "delivery", "discount",
    "refund", "return", "cart", "price", "amount", "total", "quantity", "qty",
    "profit", "cost", "tax", "vat", "balance", "account", "ledger", "commerce",
    "retail", "ecommerce", "b2b", "crm", "erp", "company", "merchant", "unit",
}


def _tokenize_identifier(name: str) -> set[str]:
    norm = name.translate(_TR_TRANS)
    # camelCase ayır
    norm = re.sub(r"([a-z])([A-Z])", r"\1_\2", norm).lower()
    return {tok for tok in re.split(r"[^a-z0-9]+", norm) if len(tok) >= 2}


def _match_sme_tokens(tokens: set[str]) -> set[str]:
    hits = set()
    for tok in tokens:
        if tok in _SME_KEYWORDS:
            hits.add(tok)
            continue
        for kw in _SME_KEYWORDS:
            if len(kw) >= 4 and tok.startswith(kw):
                hits.add(kw)
                break
    return hits


def _check_sme_domain(schema: list[dict]) -> tuple[bool, Optional[str]]:
    """
    Veritabanı şemasındaki tablo ve sütun adlarını analiz ederek
    veri setinin KOBİ / ticari işletme süreçleriyle ilgili olup olmadığını belirler.
    """
    if not schema:
        return False, _SME_WARNING_MSG

    table_matches = set()
    all_matches = set()

    for tbl in schema:
        t_tokens = _tokenize_identifier(tbl.get("table", ""))
        t_hits = _match_sme_tokens(t_tokens)
        table_matches.update(t_hits)
        all_matches.update(t_hits)
        for col in tbl.get("columns", []):
            c_tokens = _tokenize_identifier(col.get("name", ""))
            all_matches.update(_match_sme_tokens(c_tokens))

    # Güçlü kural eşleşmesi: tablo adında KOBİ terimi varsa veya en az 2 farklı KOBİ anahtar kelimesi geçtiyse
    if table_matches or len(all_matches) >= 2:
        return True, None

    # Belirsiz veya eşleşmesiz durumda LLM kontrolü (Gemini mevcutsa)
    client = _get_gemini_client()
    if client is not None:
        try:
            schema_summary = "; ".join(
                f"{t['table']}({', '.join(c['name'] for c in t['columns'][:12])})"
                for t in schema[:10]
            )
            prompt = (
                "Aşağıdaki veritabanı şemasının KOBİ / ticari işletme süreçleriyle "
                "(satış, sipariş, müşteri, ürün, stok, kategori, ödeme, fatura, gelir, gider, tedarik, çalışan vb.) "
                "ilgili olup olmadığını değerlendir. Spor, film, hava durumu, tıbbi veri, oyun vb. ilgisiz alanlar için false döndür.\n"
                f"Şema: {schema_summary}\n"
                'Sadece JSON döndür: {"is_sme": true} veya {"is_sme": false}'
            )
            resp = _generate_content_with_fallback(client, prompt)
            raw = (resp.text or "").strip()
            m = re.search(r'"is_sme"\s*:\s*(true|false)', raw, re.IGNORECASE)
            if m:
                is_sme = m.group(1).lower() == "true"
                return (True, None) if is_sme else (False, _SME_WARNING_MSG)
        except Exception:
            pass

    return False, _SME_WARNING_MSG


# ── SQL güvenlik kontrolü ──────────────────────────────────────────────────

_FORBIDDEN = re.compile(
    r"\b(DROP|DELETE|UPDATE|INSERT|ALTER|CREATE|TRUNCATE|REPLACE|ATTACH|DETACH)\b",
    re.IGNORECASE,
)


def _is_safe_sql(sql: str) -> bool:
    return not bool(_FORBIDDEN.search(sql))


# ── Kullanıcıya ait DB kaydını bul ────────────────────────────────────────

def _find_db_record(user: dict, db_id: str) -> dict:
    for db in user.get("databases", []):
        if db["id"] == db_id:
            return db
    raise HTTPException(status_code=404, detail="Veritabanı bulunamadı.")


# ── Sorgu geçmişi dosya yolu ───────────────────────────────────────────────

def _history_path(user_id: str) -> Path:
    return DATA_DIR / user_id / "history.json"


def _load_history(user_id: str) -> list[dict]:
    p = _history_path(user_id)
    if not p.exists():
        return []
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return []


def _save_history(user_id: str, entries: list[dict]) -> None:
    p = _history_path(user_id)
    p.parent.mkdir(parents=True, exist_ok=True)
    # Sadece son 100 kaydı sakla
    p.write_text(json.dumps(entries[:100], ensure_ascii=False, indent=2), encoding="utf-8")


# ===========================================================================
# A) AUTH ENDPOINT'LERİ  (değişmedi, olduğu gibi korundu)
# ===========================================================================

@app.post("/api/auth/register")
async def register(body: dict):
    email    = body.get("email", "").strip().lower()
    password = body.get("password", "")
    company  = body.get("company", "").strip()

    if not email or not password:
        raise HTTPException(status_code=400, detail="E-posta ve şifre zorunludur.")

    data = load_auth()
    for u in data["users"].values():
        if u["email"].lower() == email:
            raise HTTPException(status_code=400, detail="Bu e-posta adresi zaten kayıtlı.")

    salt          = secrets.token_hex(16)
    password_hash = _hash_password(salt, password)
    user_id       = secrets.token_urlsafe(16)

    user_dir = DATA_DIR / user_id
    user_dir.mkdir(parents=True, exist_ok=True)

    new_user = {
        "id": user_id, "email": email, "company": company,
        "password_hash": password_hash, "salt": salt,
        "created_at": _now_iso(), "databases": [],
    }
    data["users"][user_id] = new_user
    save_auth(data)

    token = _create_session(user_id)
    return {"token": token, "user": {"id": user_id, "email": email, "company": company}}


@app.post("/api/auth/login")
async def login(body: dict):
    email    = body.get("email", "").strip().lower()
    password = body.get("password", "")

    if not email or not password:
        raise HTTPException(status_code=400, detail="E-posta ve şifre zorunludur.")

    data = load_auth()
    user = next((u for u in data["users"].values() if u["email"].lower() == email), None)
    if user is None or _hash_password(user["salt"], password) != user["password_hash"]:
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    token = _create_session(user["id"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "company": user["company"]}}


@app.post("/api/auth/logout")
async def logout(authorization: Optional[str] = Header(default=None)):
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Authorization başlığı eksik.")
    data = load_auth()
    if token in data["sessions"]:
        del data["sessions"][token]
        save_auth(data)
    return {"message": "Başarıyla çıkış yapıldı."}


@app.get("/api/auth/me")
async def me(user: dict = Depends(_require_user)):
    # Şemayı ve hızlı sorguları ekleyerek taze veri döndür
    data         = load_auth()
    fresh_user   = data["users"].get(user["id"], user)
    databases    = fresh_user.get("databases", [])
    enriched_dbs = []
    auth_dirty   = False
    for db in databases:
        db_path = DATA_DIR / user["id"] / db["saved_as"]
        schema  = _read_schema(db_path)
        if db_path.exists() and not db.get("quick_suggestions") and schema:
            db["quick_suggestions"] = _build_deterministic_quick_suggestions(db_path, schema)
            auth_dirty = True
        enriched_dbs.append({**db, "schema": schema, "exists": db_path.exists()})
    if auth_dirty:
        save_auth(data)
    return {
        "user": {"id": user["id"], "email": user["email"], "company": user["company"]},
        "databases": enriched_dbs,
        "deleted_databases": fresh_user.get("deleted_databases", []),
    }


# ===========================================================================
# B) VERİTABANI UPLOAD / LIST / DELETE  (Excel/CSV + Introspection eklendi)
# ===========================================================================

_ALLOWED_EXTS = {".db", ".sqlite", ".sql", ".xlsx", ".xls", ".csv"}


@app.post("/api/db/upload")
@app.post("/databases/upload")
async def upload_db(
    file: UploadFile = File(...),
    label: Optional[str] = Form(default=None),
    auto_restore: bool = Form(default=False),
    display_filename: Optional[str] = Form(default=None),
    authorization: Optional[str] = Header(default=None),
):
    # Auth
    token = authorization[7:] if (authorization and authorization.startswith("Bearer ")) else None
    user  = get_user_from_token(token)
    if user is None:
        raise HTTPException(status_code=401, detail="Geçersiz veya süresi dolmuş oturum.")

    uploaded_filename = (file.filename or "").strip()
    original_filename = (display_filename or uploaded_filename).strip()
    ext = Path(uploaded_filename).suffix.lower()

    if ext not in _ALLOWED_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Desteklenmeyen dosya türü. İzin verilenler: {', '.join(sorted(_ALLOWED_EXTS))}"
        )

    if auto_restore:
        auth_check = load_auth()
        deleted_list = auth_check.get("users", {}).get(user["id"], {}).get("deleted_databases", [])
        if any(
            (d.get("filename") or "").strip().lower() == original_filename.lower()
            for d in deleted_list
        ):
            raise HTTPException(
                status_code=410,
                detail="Bu veritabanı kalıcı olarak silindiği için otomatik geri yüklenmedi.",
            )

    db_id      = secrets.token_urlsafe(16)
    save_name  = f"db_{db_id}.db"
    user_dir   = DATA_DIR / user["id"]
    user_dir.mkdir(parents=True, exist_ok=True)
    dest_path  = user_dir / save_name

    # Dosyayı geçici konuma kaydet
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = Path(tmp.name)
    file.file.close()

    try:
        if ext in (".db", ".sqlite"):
            # Doğrudan kopyala
            shutil.move(str(tmp_path), str(dest_path))
            schema = _read_schema(dest_path)
        else:
            # SQL / Excel / CSV → SQLite dönüştür
            schema = _convert_to_sqlite(tmp_path, dest_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)

    # KOBİ alanı uygunluk kontrolü — uygun değilse kaydetmeden ve hızlı sorgu üretmeden reddet
    is_sme_domain, domain_warning = _check_sme_domain(schema)
    if not is_sme_domain:
        _close_sqlite_connections_for_path(dest_path)
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=400,
            detail=domain_warning or _SME_WARNING_MSG,
        )

    # Şemaya özel kategorize hızlı sorguları ve doğrulanmış SQL'lerini üret
    quick_suggestions = _generate_quick_suggestions(dest_path, schema)

    # Sadece tablo adlarını kaydet (tam şema /api/auth/me veya /api/db/list ile gelir)
    table_names = [t["table"] for t in schema]

    db_record = {
        "id":                db_id,
        "filename":          original_filename,
        "saved_as":          save_name,
        "label":             (label.strip() if label else original_filename),
        "uploaded_at":       _now_iso(),
        "tables":            table_names,
        "quick_suggestions": quick_suggestions,
    }

    data = load_auth()
    user_entry = data["users"][user["id"]]
    if not auto_restore and user_entry.get("deleted_databases"):
        user_entry["deleted_databases"] = [
            d for d in user_entry["deleted_databases"]
            if (d.get("filename") or "").strip().lower() != original_filename.lower()
        ]
    user_entry["databases"].append(db_record)
    save_auth(data)

    return {
        **db_record,
        "schema": schema,
        "exists": True,
        "is_sme_domain": is_sme_domain,
        "domain_warning": domain_warning,
    }


@app.get("/api/db/list")
async def list_dbs(user: dict = Depends(_require_user)):
    data       = load_auth()
    fresh_user = data["users"].get(user["id"], {})
    databases  = fresh_user.get("databases", [])

    enriched   = []
    auth_dirty = False
    for db in databases:
        db_path = DATA_DIR / user["id"] / db["saved_as"]
        schema  = _read_schema(db_path)
        if db_path.exists() and not db.get("quick_suggestions") and schema:
            db["quick_suggestions"] = _build_deterministic_quick_suggestions(db_path, schema)
            auth_dirty = True
        enriched.append({**db, "schema": schema, "exists": db_path.exists()})

    if auth_dirty:
        save_auth(data)

    return {"databases": enriched}


def _close_sqlite_connections_for_path(db_path: Path) -> None:
    """Açık kalmış olabilecek SQLite bağlantılarını güvenli şekilde kapatır."""
    target = str(db_path.resolve())
    for obj in gc.get_objects():
        if isinstance(obj, sqlite3.Connection):
            try:
                rows = obj.execute("PRAGMA database_list").fetchall()
                if any(len(r) >= 3 and r[2] == target for r in rows):
                    obj.close()
            except Exception:
                pass
    gc.collect()


def _delete_user_database(
    user_id: str,
    db_id: Optional[str] = None,
    filename: Optional[str] = None,
) -> dict:
    """Kullanıcının veritabanını (disk + meta + sorgu geçmişi) hatasız ve idempotent şekilde siler."""
    clean_filename = (filename or "").strip()
    clean_db_id = (db_id or "").strip()
    if not clean_filename and not clean_db_id:
        raise HTTPException(status_code=400, detail="filename veya db_id parametresi zorunludur.")

    with _lock:
        data = load_auth()
        user_data = data.get("users", {}).get(user_id)
        if user_data is None:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

        databases = user_data.get("databases", [])
        matched_records = []
        remaining_records = []
        for rec in databases:
            matches_id = bool(clean_db_id and rec.get("id") == clean_db_id)
            matches_name = bool(
                clean_filename
                and (rec.get("filename") == clean_filename or rec.get("saved_as") == clean_filename)
            )
            if matches_id or matches_name:
                matched_records.append(rec)
            else:
                remaining_records.append(rec)

        user_dir = (DATA_DIR / user_id).resolve()
        deleted_ids: set[str] = set()
        deleted_filenames: set[str] = set()

        if clean_db_id:
            deleted_ids.add(clean_db_id)
        if clean_filename:
            deleted_filenames.add(clean_filename)

        for rec in matched_records:
            if rec.get("id"):
                deleted_ids.add(rec["id"])
            if rec.get("filename"):
                deleted_filenames.add(rec["filename"])
            saved_as = rec.get("saved_as")
            if saved_as:
                file_path = (user_dir / Path(saved_as).name).resolve()
                if file_path.parent == user_dir:
                    _close_sqlite_connections_for_path(file_path)
                    if os.path.exists(file_path):
                        try:
                            os.remove(file_path)
                        except OSError:
                            pass

        # Doğrudan filename ile diskte dosya varsa (örn. serverless dışı veya ham dosya) onu da temizle
        if clean_filename:
            direct_path = (user_dir / Path(clean_filename).name).resolve()
            if direct_path.parent == user_dir:
                _close_sqlite_connections_for_path(direct_path)
                if os.path.exists(direct_path):
                    try:
                        os.remove(direct_path)
                    except OSError:
                        pass

        user_data["databases"] = remaining_records
        deleted_list = user_data.setdefault("deleted_databases", [])
        existing_del_keys = {
            (d.get("id") or "", (d.get("filename") or "").strip().lower())
            for d in deleted_list
        }
        now_iso = _now_iso()
        for did in deleted_ids or {None}:
            for dfname in deleted_filenames or {None}:
                key = (did or "", (dfname or "").strip().lower())
                if key != ("", "") and key not in existing_del_keys:
                    deleted_list.append({
                        "id": did,
                        "filename": dfname,
                        "deleted_at": now_iso,
                    })
                    existing_del_keys.add(key)

        data["users"][user_id] = user_data
        save_auth(data)

        # İlişkili sorgu geçmişi kayıtlarını temizle (cascade delete)
        deleted_filenames_lower = {
            f.strip().lower() for f in deleted_filenames if f
        }
        history = _load_history(user_id)
        filtered_history = [
            entry for entry in history
            if entry.get("db_id") not in deleted_ids
            and entry.get("db_filename") not in deleted_filenames
            and (entry.get("db_filename") or "").strip().lower() not in deleted_filenames_lower
        ]
        if len(filtered_history) != len(history):
            _save_history(user_id, filtered_history)

    return {
        "message": "Veritabanı ve ilişkili sorgu geçmişi başarıyla silindi.",
        "deleted_id": clean_db_id or (next(iter(deleted_ids), None)),
        "deleted_ids": list(deleted_ids),
        "deleted_filename": clean_filename or (next(iter(deleted_filenames), None)),
    }


@app.delete("/api/databases")
@app.delete("/databases")
async def delete_db_by_query(
    filename: Optional[str] = Query(default=None),
    db_id: Optional[str] = Query(default=None),
    user: dict = Depends(_require_user),
):
    return _delete_user_database(user["id"], db_id=db_id, filename=filename)


@app.delete("/api/db/{db_id}")
@app.delete("/api/databases/{db_id}")
@app.delete("/databases/{db_id}")
async def delete_db(db_id: str, user: dict = Depends(_require_user)):
    return _delete_user_database(user["id"], db_id=db_id)


@app.get("/api/db/{db_id}/schema")
async def get_schema(db_id: str, user: dict = Depends(_require_user)):
    """Tek bir DB'nin anlık şema bilgisini döndürür."""
    db_record = _find_db_record(user, db_id)
    db_path   = DATA_DIR / user["id"] / db_record["saved_as"]
    schema    = _read_schema(db_path)
    return {"db_id": db_id, "schema": schema}


@app.get("/api/db/{db_id}/download")
@app.get("/api/databases/{db_id}/download")
async def download_db(db_id: str, user: dict = Depends(_require_user)):
    """Dönüştürülmüş SQLite (.db) dosyasını istemci IndexedDB senkronizasyonu için döndürür."""
    db_record = _find_db_record(user, db_id)
    db_path   = DATA_DIR / user["id"] / db_record["saved_as"]
    if not db_path.exists():
        raise HTTPException(status_code=404, detail="Veritabanı dosyası sunucuda bulunamadı.")
    download_name = f"{Path(db_record.get('filename') or 'database').stem}.db"
    return FileResponse(
        path=str(db_path),
        media_type="application/x-sqlite3",
        filename=download_name,
    )


# ===========================================================================
# C) SORGU GEÇMİŞİ  (sunucu taraflı, kullanıcı bazlı izole)
# ===========================================================================

@app.get("/api/history")
async def get_history(user: dict = Depends(_require_user)):
    """
    Kullanıcıya özel sorgu geçmişini döndürür (en yeniden eskiye).
    """
    return _load_history(user["id"])


@app.post("/api/history")
async def add_history(body: dict, user: dict = Depends(_require_user)):
    """
    Yeni bir sorgu geçmişi kaydı ekler.

    Request body:
      {
        "query":       "Geçen ay en çok satan 5 ürün?",
        "db_id":       "abc123",
        "db_filename": "kobi_satis.db",
        "sql":         "SELECT ...",
        "summary":     "En Yüksek Cirolu 5 Ürün",
        "row_count":   5
      }
    """
    required = ["query", "db_id"]
    for field in required:
        if not body.get(field):
            raise HTTPException(status_code=400, detail=f"'{field}' alanı zorunludur.")

    entry = {
        "id":          secrets.token_urlsafe(8),
        "query":       body.get("query", ""),
        "db_id":       body.get("db_id", ""),
        "db_filename": body.get("db_filename", ""),
        "sql":         body.get("sql", ""),
        "summary":     body.get("summary", ""),
        "row_count":   body.get("row_count", 0),
        "created_at":  _now_iso(),
    }

    history = _load_history(user["id"])
    history.insert(0, entry)   # en yeni başa
    _save_history(user["id"], history)

    return entry


@app.delete("/api/history")
async def clear_history(user: dict = Depends(_require_user)):
    """Kullanıcının tüm sorgu geçmişini siler."""
    p = _history_path(user["id"])
    if p.exists():
        p.unlink()
    return {"message": "Sorgu geçmişi temizlendi."}


@app.delete("/api/history/{entry_id}")
async def delete_history_entry(entry_id: str, user: dict = Depends(_require_user)):
    """Tek bir geçmiş kaydını siler."""
    history = _load_history(user["id"])
    new_history = [e for e in history if e["id"] != entry_id]
    if len(new_history) == len(history):
        raise HTTPException(status_code=404, detail="Geçmiş kaydı bulunamadı.")
    _save_history(user["id"], new_history)
    return {"message": "Kayıt silindi."}


# ===========================================================================
# D) TEXT-TO-SQL SORGU ENDPOİNT'İ  (Gemini + Self-Healing döngüsü)
# ===========================================================================

def _build_prompt(natural_query: str, schema_text: str, error_msg: str = "") -> str:
    error_section = ""
    if error_msg:
        error_section = f"""
Önceki SQL sorgusu şu hatayı verdi:
---
{error_msg}
---
Lütfen hatayı düzelterek yeni bir SQL sorgusu üret.
"""
    return f"""Sen bir SQLite Text-to-SQL asistanısın. Sadece SELECT sorguları üretebilirsin.
Kullanıcının sorusunu analiz et ve aşağıdaki şemaya uygun geçerli bir SQLite SELECT sorgusu yaz.

Veritabanı Şeması:
---
{schema_text}
---
{error_section}
Kullanıcı Sorusu (Türkçe): {natural_query}

Kurallar:
- Yalnızca tek bir SELECT sorgusu döndür.
- DROP, DELETE, UPDATE, INSERT, ALTER içeren sorgular üretme.
- Tablo ve sütun adlarını şemadaki gibi tam olarak kullan.
- Türkçe karakter içeren değerleri doğru yaz.
- Yalnızca kullanıcının sorusunda istenen temel sütunları seç; gereksiz ekstra açıklama sütunları ekleme.
- Ciro, satış tutarı, sipariş adedi ve müşteri harcaması hesaplanırken aksi belirtilmedikçe iptal edilen siparişleri hariç tut (Durum != 'İptal').
- Ürün listeleme, sayma ve stok analizlerinde aksi belirtilmedikçe yalnızca aktif ürünleri getir (AktifMi = 1).
- Sadece SQL kodu döndür, açıklama ekleme, markdown kullanma.
"""


def _extract_sql(raw: str) -> str:
    """LLM çıktısından saf SQL kodunu ayıklar."""
    # ```sql ... ``` bloğu varsa içini al
    md = re.search(r"```(?:sql)?\s*(.*?)```", raw, re.DOTALL | re.IGNORECASE)
    if md:
        return md.group(1).strip()
    # Yoksa tüm metni temizle
    return raw.strip()


_FAST_PATH_QUERIES = {
    "en çok satan 5 ürün",
    "stoğu kritik ürünler",
    "2024 aylık ciro analizi",
    "bölge bazlı satış dağılımı",
    "iptal oranı en yüksek şehirler",
}


def _normalize_turkish_query(text: str) -> str:
    """Türkçe karakter duyarlı küçük harfe çevirme ve boşluk sadeleştirme."""
    return " ".join(text.replace("İ", "i").replace("I", "ı").lower().split())


def _match_local_fallback_sql(natural_query: str, schema: list[dict]) -> Optional[str]:
    """
    Tüm Gemini modellerinin kotası dolduğunda veya erişilemediğinde
    kobi_satis.db şemasındaki hızlı sorgular için hazır SQL döndürür.
    """
    table_names = {t.get("table", "") for t in schema}
    q = _normalize_turkish_query(natural_query)

    if ("en çok satan" in q or "en cok satan" in q) and {"SiparisDetay", "Urunler"}.issubset(table_names):
        return (
            "SELECT u.UrunAdi, SUM(sd.Adet) AS ToplamSatisAdedi, "
            "ROUND(SUM(sd.SatirToplami), 2) AS ToplamCiro "
            "FROM SiparisDetay sd "
            "JOIN Urunler u ON sd.UrunID = u.UrunID "
            "GROUP BY u.UrunID, u.UrunAdi "
            "ORDER BY ToplamSatisAdedi DESC "
            "LIMIT 5"
        )

    if ("stoğu kritik" in q or "stogu kritik" in q or "kritik stok" in q) and "Urunler" in table_names:
        return (
            "SELECT UrunAdi, StokMiktari, Marka, BirimFiyat "
            "FROM Urunler "
            "WHERE StokMiktari < 20 AND AktifMi = 1 "
            "ORDER BY StokMiktari ASC"
        )

    if "2024" in q and ("ciro" in q or "aylık" in q or "aylik" in q) and "Siparisler" in table_names:
        return (
            "SELECT strftime('%Y-%m', SiparisTarihi) AS Ay, "
            "COUNT(*) AS SiparisSayisi, "
            "ROUND(SUM(ToplamTutar), 2) AS ToplamCiro "
            "FROM Siparisler "
            "WHERE strftime('%Y', SiparisTarihi) = '2024' AND Durum != 'İptal' "
            "GROUP BY Ay "
            "ORDER BY Ay ASC"
        )

    if ("bölge" in q or "bolge" in q) and ("satış" in q or "satis" in q or "dağılım" in q or "dagilim" in q) and {"Siparisler", "Musteriler"}.issubset(table_names):
        return (
            "SELECT m.Bolge, COUNT(s.SiparisID) AS SiparisSayisi, "
            "ROUND(SUM(s.ToplamTutar), 2) AS ToplamCiro "
            "FROM Siparisler s "
            "JOIN Musteriler m ON s.MusteriID = m.MusteriID "
            "WHERE s.Durum != 'İptal' "
            "GROUP BY m.Bolge "
            "ORDER BY ToplamCiro DESC"
        )

    if ("iptal" in q) and ("şehir" in q or "sehir" in q) and {"Siparisler", "Musteriler"}.issubset(table_names):
        return (
            "SELECT m.Sehir, COUNT(*) AS ToplamSiparis, "
            "SUM(CASE WHEN s.Durum = 'İptal' THEN 1 ELSE 0 END) AS IptalSayisi, "
            "ROUND(100.0 * SUM(CASE WHEN s.Durum = 'İptal' THEN 1 ELSE 0 END) / COUNT(*), 2) AS IptalOraniYuzde "
            "FROM Siparisler s "
            "JOIN Musteriler m ON s.MusteriID = m.MusteriID "
            "GROUP BY m.Sehir "
            "HAVING COUNT(*) > 0 "
            "ORDER BY IptalOraniYuzde DESC, IptalSayisi DESC "
            "LIMIT 10"
        )

    return None


def _build_local_summary(natural_query: str, columns: list[str], rows: list[list]) -> str:
    """Gemini özeti üretilemediğinde tablo verisinden 3-4 maddelik yerel yönetici özeti üretir."""
    if not rows:
        return (
            f"• \"{natural_query}\" sorgusu için veritabanında eşleşen kayıt bulunmamıştır.\n"
            "• Filtre kriterleri genişletilerek yeniden analiz yapılması önerilir.\n"
            "• Mevcut dönemde ilgili kalemlerde olağan dışı bir hareket tespit edilmemiştir."
        )

    bullets = [f"• \"{natural_query}\" analizi kapsamında toplam {len(rows)} kayıt değerlendirilmiştir."]

    # İlk anlamlı sayısal sütunu (ID olmayan) ve metin etiket sütununu tespit et
    num_col_idx = None
    for idx in range(len(columns)):
        if columns[idx].lower().endswith("id"):
            continue
        vals = [r[idx] for r in rows if r[idx] is not None]
        if vals and all(isinstance(v, (int, float)) for v in vals):
            num_col_idx = idx
            break

    label_col_idx = 0
    for idx in range(len(columns)):
        vals = [r[idx] for r in rows if r[idx] is not None]
        if vals and any(isinstance(v, str) for v in vals):
            label_col_idx = idx
            break

    if num_col_idx is not None:
        num_vals = [float(r[num_col_idx]) for r in rows if isinstance(r[num_col_idx], (int, float))]
        col_name = columns[num_col_idx]
        first_label = str(rows[0][label_col_idx]) if columns else "İlk kayıt"
        top_val = rows[0][num_col_idx]
        top_fmt = f"{top_val:,.2f}" if isinstance(top_val, float) and not top_val.is_integer() else f"{int(top_val):,}" if isinstance(top_val, (int, float)) else str(top_val)
        bullets.append(f"• İlk sırada yer alan \"{first_label}\" kaydında {col_name} değeri {top_fmt} olarak ölçülmüştür.")
        if len(num_vals) > 1:
            avg_val = sum(num_vals) / len(num_vals)
            tot_val = sum(num_vals)
            bullets.append(
                f"• Listelenen kayıtların {col_name} ortalaması {avg_val:,.2f}, toplamı ise {tot_val:,.2f} seviyesindedir."
            )

    q_lower = natural_query.replace("İ", "i").replace("I", "ı").lower()
    if "stok" in q_lower:
        bullets.append("• Kritik stok seviyesindeki ürünler için satış kaybını önlemek adına acil tedarik planlanmalıdır.")
    elif "iptal" in q_lower:
        bullets.append("• İptal oranı yüksek şehirlerde teslimat ve müşteri memnuniyeti süreçleri öncelikli olarak gözden geçirilmelidir.")
    elif "bölge" in q_lower or "bolge" in q_lower:
        bullets.append("• Yüksek ciro üreten bölgelerdeki başarılı kampanya stratejilerinin diğer bölgelere yaygınlaştırılması önerilir.")
    else:
        bullets.append("• Öne çıkan kalemler stok ve pazarlama bütçesi planlamasında önceliklendirilmelidir.")

    return "\n".join(bullets[:4])


def _run_sql(db_path: Path, sql: str) -> tuple[list[str], list[list]]:
    """SQL'i çalıştırır. (columns, rows) döndürür."""
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        cur  = conn.execute(sql)
        rows = cur.fetchall()
        cols = [d[0] for d in cur.description] if cur.description else []
        return cols, [list(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/query")
async def run_query(body: dict, user: dict = Depends(_require_user)):
    """
    Kullanıcının doğal dil sorusunu seçili DB üzerinde SQL'e çevirip çalıştırır.

    Request body:
      {
        "query":    "Geçen ay en çok satan 5 ürün nedir?",
        "db_id":    "abc123"
      }

    Response:
      {
        "sql":            "SELECT ...",
        "columns":        ["urun", "toplam"],
        "rows":           [[...], ...],
        "row_count":      5,
        "execution_ms":   142,
        "retries":        0,
        "schema":         [...],
        "natural_summary": "..."
      }
    """
    natural_query       = (body.get("query") or "").strip()
    db_id               = (body.get("db_id") or "").strip()
    quick_suggestion_id = (body.get("quick_suggestion_id") or "").strip()

    if not natural_query:
        raise HTTPException(status_code=400, detail="'query' alanı zorunludur.")
    if not db_id:
        raise HTTPException(status_code=400, detail="'db_id' alanı zorunludur.")

    # DB kaydını ve dosyasını doğrula
    db_record = _find_db_record(user, db_id)
    db_path   = DATA_DIR / user["id"] / db_record["saved_as"]
    if not db_path.exists():
        raise HTTPException(status_code=404, detail="Veritabanı dosyası sunucuda bulunamadı.")

    # Şemayı oku
    schema      = _read_schema(db_path)
    schema_text = _schema_to_text(schema)

    import time
    t_start = time.time()

    sql        = ""
    columns: list[str] = []
    rows: list[list]   = []
    retries    = 0
    used_fast_path = False

    # ── Fast-Path 1: Veritabanı meta verisindeki önceden doğrulanmış hızlı sorgu ──
    if quick_suggestion_id:
        matched_qs = next(
            (s for s in db_record.get("quick_suggestions", []) if s.get("id") == quick_suggestion_id),
            None,
        )
        if matched_qs and matched_qs.get("sql") and _is_safe_sql(matched_qs["sql"]):
            try:
                columns, rows = _run_sql(db_path, matched_qs["sql"])
                sql = matched_qs["sql"]
                used_fast_path = True
            except sqlite3.Error:
                pass  # Beklenmeyen şema uyuşmazlığında normal Text-to-SQL akışına düş

    # ── Fast-Path 2: Bilinen KOBİ şeması için yerleşik hızlı sorgular ──
    if not used_fast_path and _normalize_turkish_query(natural_query) in _FAST_PATH_QUERIES:
        fast_sql = _match_local_fallback_sql(natural_query, schema)
        if fast_sql and _is_safe_sql(fast_sql):
            try:
                columns, rows = _run_sql(db_path, fast_sql)
                sql = fast_sql
                used_fast_path = True
            except sqlite3.Error:
                pass  # Şema/sütun uyuşmazlığı olursa normal Gemini akışına düş

    used_local_fallback = used_fast_path

    if not used_fast_path:
        # Gemini yoksa veya API anahtarı tanımlı değilse mock SQL döndür
        if not GEMINI_OK or not _GEMINI_API_KEY:
            mock_sql = f"-- GEMINI_API_KEY tanımlı değil\nSELECT * FROM {schema[0]['table'] if schema else 'tablo'} LIMIT 10;"
            return {
                "sql":             mock_sql,
                "columns":         [],
                "rows":            [],
                "row_count":       0,
                "execution_ms":    0,
                "retries":         0,
                "schema":          schema,
                "natural_summary": "Gemini API anahtarı tanımlı değil. Lütfen GEMINI_API_KEY ortam değişkenini ayarlayın.",
                "error":           "GEMINI_API_KEY eksik",
            }

        # ── Self-Healing Text-to-SQL döngüsü ─────────────────────────────────
        client     = _get_gemini_client()
        error_msg  = ""

        # Düşünme (thinking) kapalı, hızlı yanıt için yapılandırma (20 sn zaman aşımı)
        _gen_config = _build_gen_config()

        for attempt in range(MAX_RETRIES + 1):
            retries = attempt

            # 1. Prompt oluştur ve SQL üret (tüm modeller kota/erişim hatası verirse yerel fallback dene)
            prompt = _build_prompt(natural_query, schema_text, error_msg)
            try:
                resp = _generate_content_with_fallback(client, prompt, _gen_config)
                sql = _extract_sql(resp.text)
            except Exception as e:
                fallback_sql = _match_local_fallback_sql(natural_query, schema)
                if fallback_sql:
                    sql = fallback_sql
                    used_local_fallback = True
                else:
                    raise HTTPException(status_code=502, detail=f"Gemini API hatası: {str(e)}")

            # 2. Güvenlik kontrolü
            if not _is_safe_sql(sql):
                raise HTTPException(
                    status_code=400,
                    detail="Güvenlik ihlali: Yalnızca SELECT sorguları çalıştırılabilir."
                )

            # 3. SQL'i çalıştır
            try:
                columns, rows = _run_sql(db_path, sql)
                error_msg = ""
                break  # başarılı
            except sqlite3.Error as e:
                error_msg = str(e)
                if attempt == MAX_RETRIES:
                    raise HTTPException(
                        status_code=422,
                        detail=f"SQL {MAX_RETRIES} denemede düzeltilemedi. Son hata: {error_msg}"
                    )

    execution_ms = int((time.time() - t_start) * 1000)

    # 4. Yönetici Özeti üret — 3-4 madde, karar destek odaklı (API kota aşımında yerel özet üret)
    natural_summary = ""
    if used_local_fallback:
        natural_summary = _build_local_summary(natural_query, columns, rows)
    else:
        try:
            # İlk 10 satırı özet için hazırla
            preview_rows = rows[:10]
            preview_text = ""
            if columns and preview_rows:
                header = " | ".join(columns)
                data_lines = [" | ".join(str(v) for v in row) for row in preview_rows]
                preview_text = header + "\n" + "\n".join(data_lines)

            summary_prompt = (
                f"Sen bir iş zekası analistisin. Aşağıdaki sorgu sonucunu analiz et ve "
                f"yöneticiye karar destek odaklı, kısa ve net bir Yönetici Özeti (Executive Summary) yaz.\n\n"
                f"Kullanıcının sorusu: {natural_query}\n"
                f"Toplam {len(rows)} kayıt döndü.\n"
                f"{'İlk kayıtlar:' + chr(10) + preview_text if preview_text else ''}\n\n"
                f"Kurallar:\n"
                f"- Tam olarak 3-4 madde yaz, her madde '• ' ile başlasın.\n"
                f"- Her madde max 1 cümle, açık ve ölçülebilir bir bulgu veya öneride bulunsun.\n"
                f"- Türkçe yaz, teknik jargon kullanma.\n"
                f"- Sadece maddeleri döndür, başlık veya ek açıklama ekleme.\n"
            )
            summary_resp = _generate_content_with_fallback(client, summary_prompt, _gen_config)
            natural_summary = (getattr(summary_resp, "text", None) or "").strip()
            if not natural_summary:
                natural_summary = _build_local_summary(natural_query, columns, rows)
        except Exception:
            natural_summary = _build_local_summary(natural_query, columns, rows)

    # 5. Sorgu geçmişini otomatik kaydet (sunucu taraflı)
    history_entry = {
        "id":          secrets.token_urlsafe(8),
        "query":       natural_query,
        "db_id":       db_id,
        "db_filename": db_record["filename"],
        "sql":         sql,
        "summary":     natural_summary,
        "row_count":   len(rows),
        "created_at":  _now_iso(),
    }
    history = _load_history(user["id"])
    history.insert(0, history_entry)
    _save_history(user["id"], history)

    return {
        "sql":             sql,
        "columns":         columns,
        "rows":            rows,
        "row_count":       len(rows),
        "execution_ms":    execution_ms,
        "retries":         retries,
        "schema":          schema,
        "natural_summary": natural_summary,
    }


# ===========================================================================
# Run
# ===========================================================================
if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
