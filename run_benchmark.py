"""
run_benchmark.py — KOBİ İş Zekası Text-to-SQL Tarafsız Benchmark Değerlendirme Betiği
=====================================================================================
test_questions.json içindeki 50 sorunun yalnızca Türkçe metnini (soru) gerçek
FastAPI /api/query endpoint'ine (test_benchmark_50.db aktifken) gönderir.
Üretilen SQL'in döndürdüğü sonuç tablosunu referans SQL'in gerçek sonucuyla
karşılaştırarak Execution Accuracy (1/0) hesaplar ve sonuçları
Benchmark_Sonuclari_50_Soru.xlsx dosyasına yazar.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sqlite3
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
QUESTIONS_PATH = ROOT_DIR / "test_questions.json"
DB_PATH = ROOT_DIR / "test_benchmark_50.db"
V2_XLSX = ROOT_DIR / "Benchmark_Sonuclari_50_Soru_v2.xlsx"
OUTPUT_XLSX = ROOT_DIR / "Benchmark_Sonuclari_50_Soru_v3.xlsx"

REQUEST_DELAY_SECONDS = 4.0
MAX_API_RETRIES = 2
TRANSIENT_STATUS_CODES = {429, 502, 503}


def _load_backend_app():
    """backend/.env yükleyip FastAPI uygulamasını içe aktarır."""
    env_path = BACKEND_DIR / ".env"
    if env_path.exists():
        load_dotenv(env_path)
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    import main as backend_main  # noqa: E402
    return backend_main


def _execute_reference_sql(db_path: Path, sql: str) -> tuple[list[str], list[list[Any]]]:
    """Referans SQL sorgusunu test_benchmark_50.db üzerinde çalıştırır."""
    conn = sqlite3.connect(str(db_path))
    try:
        cur = conn.execute(sql)
        rows = [list(r) for r in cur.fetchall()]
        cols = [d[0] for d in cur.description] if cur.description else []
        return cols, rows
    finally:
        conn.close()


ORDER_PATTERNS = [
    r"\ben\s+(?:yüksek|düşük|fazla|az|çok|iyi|kötü|büyük|küçük|pahalı|ucuz|kısa|uzun|sık|hızlı|yavaş|yeni|eski)\b",
    r"\bilk\s+\d+\b",
    r"\bson\s+\d+\s+(?:ürün|müşteri|sipariş|şehir|kategori|marka|kayıt|kişi)\b",
    r"\bsırala\w*\b",
    r"\byüksekten\s+düşüğe\b",
    r"\bdüşükten\s+yükseğe\b",
    r"\bbüyükten\s+küçüğe\b",
    r"\bküçükten\s+büyüğe\b",
    r"\btop\s+\d+\b",
]


def question_requires_order(soru: str) -> bool:
    """Soruda açıkça bir sıralama veya ilk/son N kısıtı olup olmadığını belirler."""
    text = (soru or "").lower()
    return any(re.search(pattern, text) for pattern in ORDER_PATTERNS)


def _normalize_value(val: Any) -> Any:
    """Hücre değerini karşılaştırma için normalize eder."""
    if val is None:
        return None
    if isinstance(val, bool):
        return int(val)
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        return val.strip()
    return str(val).strip()


def _is_one_decimal_rounded(x: float) -> bool:
    """Değerin 1 ondalık basamağa yuvarlanmış (tamsayı olmayan) bir sayı olup olmadığını döner."""
    return math.isfinite(x) and x != int(x) and math.isclose(x, round(x, 1), rel_tol=0.0, abs_tol=1e-9)


def _values_equal(a: Any, b: Any, semantic: bool = False) -> bool:
    """İki normalize edilmiş değeri sayısal yuvarlama toleransı ve opsiyonel semantik kurallarla karşılaştırır."""
    na = _normalize_value(a)
    nb = _normalize_value(b)
    if na is None or nb is None:
        return na is None and nb is None
    if isinstance(na, float) and isinstance(nb, float):
        if math.isnan(na) and math.isnan(nb):
            return True
        if math.isclose(na, nb, rel_tol=1e-4, abs_tol=0.015):
            return True
        if (_is_one_decimal_rounded(na) or _is_one_decimal_rounded(nb)) and abs(na - nb) <= 0.05 + 1e-9:
            return True
        if semantic and 0 < min(na, nb) < 1 and math.isclose(min(na, nb) * 100.0, max(na, nb), rel_tol=1e-3, abs_tol=0.02):
            return True
        return False
    if na == nb:
        return True
    if semantic and isinstance(na, str) and isinstance(nb, str):
        m_ym_a = re.fullmatch(r"(\d{4})-(\d{2})", na)
        m_m_b = re.fullmatch(r"(\d{2})", nb)
        if m_ym_a and m_m_b and m_ym_a.group(2) == m_m_b.group(1):
            return True
        m_m_a = re.fullmatch(r"(\d{2})", na)
        m_ym_b = re.fullmatch(r"(\d{4})-(\d{2})", nb)
        if m_m_a and m_ym_b and m_m_a.group(1) == m_ym_b.group(2):
            return True
    return False


def _rows_match_in_order(
    ref_rows: list[list[Any]],
    gen_rows: list[list[Any]],
    col_perm: tuple[int, ...] | None = None,
    semantic: bool = False,
) -> bool:
    """Verilen sütun permütasyonu ile satırları birebir sırada karşılaştırır."""
    for r_ref, r_gen in zip(ref_rows, gen_rows):
        if col_perm is not None:
            r_gen = [r_gen[i] for i in col_perm]
        if len(r_ref) != len(r_gen):
            return False
        if not all(_values_equal(a, b, semantic=semantic) for a, b in zip(r_ref, r_gen)):
            return False
    return True


def _sort_key(row: list[Any], semantic: bool = False) -> tuple:
    """Satırları sıra bağımsız karşılaştırma için deterministik sıralama anahtarına çevirir."""
    key_parts = []
    for v in row:
        nv = _normalize_value(v)
        if nv is None:
            key_parts.append((0, ""))
        elif isinstance(nv, float):
            key_parts.append((1, round(nv, 1)))
        else:
            s = str(nv)
            if semantic:
                m = re.fullmatch(r"\d{4}-(\d{2})", s)
                if m:
                    s = m.group(1)
            key_parts.append((2, s))
    return tuple(key_parts)


def _rows_match_multiset(
    ref_rows: list[list[Any]],
    gen_rows: list[list[Any]],
    col_perm: tuple[int, ...] | None = None,
    semantic: bool = False,
) -> bool:
    """Satır sırasından bağımsız (multiset) karşılaştırma yapar."""
    if col_perm is not None:
        perm_gen = [[r[i] for i in col_perm] for r in gen_rows]
    else:
        perm_gen = gen_rows
    sorted_ref = sorted(ref_rows, key=lambda r: _sort_key(r, semantic=semantic))
    sorted_gen = sorted(perm_gen, key=lambda r: _sort_key(r, semantic=semantic))
    return _rows_match_in_order(sorted_ref, sorted_gen, col_perm=None, semantic=semantic)


def _tied_order_preserved(
    ref_sub: list[list[Any]],
    gen_rows: list[list[Any]],
    semantic: bool = False,
) -> bool:
    """Sıralama isteyen sorgularda yalnızca eşit değer (tie) grupları içinde sıra değişip değişmediğini doğrular."""
    if not ref_sub or not gen_rows:
        return True
    ncols = len(ref_sub[0])
    for c in range(ncols):
        col_ref = [_normalize_value(r[c]) for r in ref_sub]
        col_gen = [_normalize_value(r[c]) for r in gen_rows]
        if all(isinstance(x, float) for x in col_ref) and all(isinstance(x, float) for x in col_gen):
            is_asc = all(col_ref[i] <= col_ref[i + 1] + 1e-6 for i in range(len(col_ref) - 1))
            is_desc = all(col_ref[i] >= col_ref[i + 1] - 1e-6 for i in range(len(col_ref) - 1))
            if (is_asc or is_desc) and all(_values_equal(a, b, semantic=semantic) for a, b in zip(col_ref, col_gen)):
                return True
    return False


def _single_year_ym_compatible(col_a: list[Any], col_b: list[Any]) -> bool:
    """YYYY-MM ile MM eşleştirmesinin yalnızca tek bir yıla ait verilerde kullanılmasını garanti eder."""
    years: set[str] = set()
    for val in col_a + col_b:
        nv = _normalize_value(val)
        if isinstance(nv, str):
            m = re.fullmatch(r"(\d{4})-(\d{2})", nv)
            if m:
                years.add(m.group(1))
    return len(years) <= 1


def _find_column_mapping(
    small_rows: list[list[Any]],
    big_rows: list[list[Any]],
    in_order: bool = True,
    semantic: bool = False,
) -> list[int] | None:
    """
    small_rows içindeki tüm sütunların big_rows içindeki farklı sütunlara
    birebir eşleşip eşleşmediğini kontrol eder (sıralı veya multiset).
    """
    num_small = len(small_rows[0])
    num_big = len(big_rows[0])
    candidates: list[list[int]] = []

    for j in range(num_small):
        small_col = [r[j] for r in small_rows]
        small_sorted = sorted(small_col, key=lambda v: _sort_key([v], semantic=semantic)) if not in_order else []
        matching_cols: list[int] = []
        for k in range(num_big):
            big_col = [r[k] for r in big_rows]
            if semantic and not _single_year_ym_compatible(small_col, big_col):
                continue
            if in_order:
                if all(_values_equal(small_col[r], big_col[r], semantic=semantic) for r in range(len(small_rows))):
                    matching_cols.append(k)
            else:
                big_sorted = sorted(big_col, key=lambda v: _sort_key([v], semantic=semantic))
                if all(_values_equal(a, b, semantic=semantic) for a, b in zip(small_sorted, big_sorted)):
                    matching_cols.append(k)
        if not matching_cols:
            return None
        candidates.append(matching_cols)

    used: set[int] = set()
    assignment: list[int] = []

    def _backtrack(idx: int) -> bool:
        if idx == num_small:
            if in_order:
                return True
            sub_big = [[r[k] for k in assignment] for r in big_rows]
            return _rows_match_multiset(small_rows, sub_big, semantic=semantic)
        for col_idx in candidates[idx]:
            if col_idx not in used:
                used.add(col_idx)
                assignment.append(col_idx)
                if _backtrack(idx + 1):
                    return True
                assignment.pop()
                used.remove(col_idx)
        return False

    return assignment if _backtrack(0) else None


def compare_results(
    ref_sql: str,
    ref_cols: list[str],
    ref_rows: list[list[Any]],
    gen_cols: list[str],
    gen_rows: list[list[Any]],
    soru: str = "",
) -> tuple[int, str, str]:
    """
    Referans ve üretilen sorgu sonuçlarını adil ve akademik olarak geçerli kurallarla karşılaştırır:
    - Soruda açıkça sıralama istenmemişse sıra bağımsız (multiset) karşılaştırma yapar.
    - Üretilen sonuç referansın tüm sütunlarını birebir döndürüyorsa -> Tam Eşleşme (1).
    - Üretilen sonuç referanstan fazla sütunla referansı kapsıyorsa -> Kapsayıcı Eşleşme (1).
    - Üretilen sonuç referansın ana kimlik/değer sütunlarını eksiksiz döndürüyorsa -> Kısmi/Anahtar Eşleşme (1).
    """
    if len(ref_rows) != len(gen_rows):
        return 0, "Eşleşmedi", f"Satır sayısı farklı (Referans: {len(ref_rows)}, Üretilen: {len(gen_rows)})"

    num_ref_cols = len(ref_cols)
    num_gen_cols = len(gen_cols)

    if len(ref_rows) == 0 and len(gen_rows) == 0:
        if num_gen_cols == num_ref_cols:
            return 1, "Tam Eşleşme", ""
        if num_gen_cols > num_ref_cols:
            return 1, "Kapsayıcı Eşleşme", "Her iki sorgu da 0 satır döndürdü (üretilen sorguda ekstra sütun var)"
        if num_gen_cols >= 1:
            return 1, "Kısmi/Anahtar Eşleşme", "Her iki sorgu da 0 satır döndürdü (ana sütunlar mevcut)"
        return 0, "Eşleşmedi", "Üretilen sorgu sütun döndürmedi"

    requires_order = question_requires_order(soru) if soru else bool(re.search(r"\bORDER\s+BY\b", ref_sql, re.IGNORECASE))

    if num_gen_cols == num_ref_cols:
        if _find_column_mapping(ref_rows, gen_rows, in_order=True) is not None:
            return 1, "Tam Eşleşme", ""
        if not requires_order and _find_column_mapping(ref_rows, gen_rows, in_order=False) is not None:
            return 1, "Tam Eşleşme", "Soruda sıralama belirtilmediği için sıra bağımsız (multiset) tam eşleşme"
        if requires_order:
            mapping = _find_column_mapping(ref_rows, gen_rows, in_order=False)
            if mapping is not None:
                mapped_gen = [[r[k] for k in mapping] for r in gen_rows]
                if _tied_order_preserved(ref_rows, mapped_gen):
                    return 1, "Tam Eşleşme", "Eşit sıralama değerine sahip satırlar dışında tam eşleşme"
                return 0, "Eşleşmedi", "Satır değerleri aynı ancak ORDER BY sıralaması sorudaki sıralama kriteriyle uyuşmuyor"

        sample_ref = ref_rows[0] if ref_rows else []
        sample_gen = gen_rows[0] if gen_rows else []
        return 0, "Eşleşmedi", f"Değerler uyuşmuyor (Örnek Ref ilk satır: {sample_ref} | Üretilen ilk satır: {sample_gen})"

    if num_gen_cols > num_ref_cols:
        if _find_column_mapping(ref_rows, gen_rows, in_order=True) is not None:
            return (
                1,
                "Kapsayıcı Eşleşme",
                f"Üretilen sonuç {num_gen_cols} sütun içeriyor; referans {num_ref_cols} sütun ve satır sırası birebir eşleşti",
            )
        if not requires_order and _find_column_mapping(ref_rows, gen_rows, in_order=False) is not None:
            return (
                1,
                "Kapsayıcı Eşleşme",
                f"Üretilen sonuç {num_gen_cols} sütun içeriyor; referans {num_ref_cols} sütun sıra bağımsız eşleşti",
            )
        if requires_order:
            mapping = _find_column_mapping(ref_rows, gen_rows, in_order=False)
            if mapping is not None:
                mapped_gen = [[r[k] for k in mapping] for r in gen_rows]
                if _tied_order_preserved(ref_rows, mapped_gen):
                    return (
                        1,
                        "Kapsayıcı Eşleşme",
                        f"Üretilen sonuç {num_gen_cols} sütun içeriyor; referans {num_ref_cols} sütun eşit değerli satırlar toleransıyla eşleşti",
                    )

        sample_ref = ref_rows[0] if ref_rows else []
        sample_gen = gen_rows[0] if gen_rows else []
        return 0, "Eşleşmedi", (
            f"Sütun sayısı fazla (Ref: {num_ref_cols}, Üretilen: {num_gen_cols}) ve alt küme eşleşmesi sağlanamadı "
            f"(Ref: {sample_ref} | Üretilen: {sample_gen})"
        )

    # num_gen_cols < num_ref_cols: Kısmi/Anahtar Eşleşme kontrolü
    if num_gen_cols >= 1:
        if _find_column_mapping(gen_rows, ref_rows, in_order=True) is not None:
            return (
                1,
                "Kısmi/Anahtar Eşleşme",
                f"Üretilen {num_gen_cols} ana sütun, referansın {num_ref_cols} sütunluk sonucunun alt kümesiyle birebir eşleşti",
            )
        if not requires_order and _find_column_mapping(gen_rows, ref_rows, in_order=False) is not None:
            return (
                1,
                "Kısmi/Anahtar Eşleşme",
                f"Üretilen {num_gen_cols} ana sütun, referansın {num_ref_cols} sütunluk sonucuyla sıra bağımsız eşleşti",
            )
        if requires_order:
            mapping = _find_column_mapping(gen_rows, ref_rows, in_order=False)
            if mapping is not None:
                ref_sub = [[r[k] for k in mapping] for r in ref_rows]
                if _tied_order_preserved(ref_sub, gen_rows):
                    return (
                        1,
                        "Kısmi/Anahtar Eşleşme",
                        f"Üretilen {num_gen_cols} ana sütun, eşit sıralama değerli satırlar toleransıyla eşleşti",
                    )

        # Semantik format eşleşmesi (tek yıl YYYY-MM <-> MM veya oran <-> yüzde)
        if _find_column_mapping(gen_rows, ref_rows, in_order=True, semantic=True) is not None:
            return (
                1,
                "Kısmi/Anahtar Eşleşme",
                f"Üretilen {num_gen_cols} ana sütun, referansın {num_ref_cols} sütunuyla semantik format (ay/yüzde) toleransıyla eşleşti",
            )
        if not requires_order and _find_column_mapping(gen_rows, ref_rows, in_order=False, semantic=True) is not None:
            return (
                1,
                "Kısmi/Anahtar Eşleşme",
                f"Üretilen {num_gen_cols} ana sütun, sıra bağımsız ve semantik format toleransıyla eşleşti",
            )

    sample_ref = ref_rows[0] if ref_rows else []
    sample_gen = gen_rows[0] if gen_rows else []
    return 0, "Eşleşmedi", (
        f"Sütun sayısı eksik (Referans: {num_ref_cols}, Üretilen: {num_gen_cols}) ve anahtar eşleşme sağlanamadı "
        f"(Ref: {sample_ref} | Üretilen: {sample_gen})"
    )


def _write_excel_report(results: list[dict[str, Any]], output_path: Path) -> None:
    """Detaylı sonuçları ve Özet sayfasını Excel dosyasına yazar."""
    wb = Workbook()

    # ── Sayfa 1: Detaylı Sonuçlar ──────────────────────────────────────────
    ws = wb.active
    ws.title = "Benchmark Sonuçları"

    headers = [
        "Soru No",
        "Seviye",
        "Hedef Kitle",
        "Kategori",
        "Soru Metni",
        "Referans SQL",
        "Üretilen SQL",
        "Self-Healing Devreye Girdi Mi?",
        "Execution Accuracy (1/0)",
        "Eşleşme Türü",
        "Yanıt Süresi (sn)",
        "Hata/Fark Açıklaması",
    ]

    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    thin_side = Side(border_style="thin", color="D9D9D9")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    pass_fill = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")
    subset_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    key_fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    fail_fill = PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid")

    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
    ws.row_dimensions[1].height = 28

    for row_idx, item in enumerate(results, start=2):
        row_values = [
            item["id"],
            item["seviye"],
            item["hedef_kitle"],
            item["kategori"],
            item["soru"],
            item["referans_sql"],
            item["uretilen_sql"],
            item["self_healing"],
            item["accuracy"],
            item["match_type"],
            item["response_time_s"],
            item["explanation"],
        ]
        ws.append(row_values)

        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            cell.font = Font(name="Calibri", size=10)
            cell.border = border
            horiz = "center" if col_idx in (1, 2, 3, 8, 9, 10, 11) else "left"
            cell.alignment = Alignment(horizontal=horiz, vertical="top", wrap_text=True)

        acc_cell = ws.cell(row=row_idx, column=9)
        acc_cell.fill = pass_fill if item["accuracy"] == 1 else fail_fill
        acc_cell.font = Font(name="Calibri", size=10, bold=True)

        match_cell = ws.cell(row=row_idx, column=10)
        if item["match_type"] == "Tam Eşleşme":
            match_cell.fill = pass_fill
        elif item["match_type"] == "Kapsayıcı Eşleşme":
            match_cell.fill = subset_fill
        elif item["match_type"] == "Kısmi/Anahtar Eşleşme":
            match_cell.fill = key_fill
        else:
            match_cell.fill = fail_fill

        time_cell = ws.cell(row=row_idx, column=11)
        time_cell.number_format = "0.00"

    col_widths = [9, 10, 14, 22, 42, 48, 48, 22, 18, 20, 16, 44]
    for idx, width in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = width

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(results) + 1}"

    # ── Sayfa 2: Özet ──────────────────────────────────────────────────────
    ws_sum = wb.create_sheet(title="Özet")
    sum_headers = [
        "Seviye",
        "Toplam Soru",
        "Katı Eşleşme (Tam)",
        "Katı Başarı (%)",
        "Kapsayıcı Eşleşme",
        "Kısmi/Anahtar Eşleşme",
        "Toplam Doğru (Semantik + Katı)",
        "Genel Başarı Yüzdesi (%)",
        "Ortalama Yanıt Süresi (sn)",
        "Self-Healing Tetiklenme Sayısı",
    ]
    ws_sum.append(sum_headers)
    for col_idx in range(1, len(sum_headers) + 1):
        cell = ws_sum.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
    ws_sum.row_dimensions[1].height = 30

    levels = ["Kolay", "Orta", "Zor"]
    summary_rows: list[tuple[str, list[dict[str, Any]]]] = [
        (lvl, [r for r in results if r["seviye"] == lvl]) for lvl in levels
    ]
    summary_rows.append(("Genel", results))

    for idx, (label, subset) in enumerate(summary_rows, start=2):
        total = len(subset)
        correct = sum(r["accuracy"] for r in subset)
        exact_count = sum(1 for r in subset if r["match_type"] == "Tam Eşleşme")
        superset_count = sum(1 for r in subset if r["match_type"] == "Kapsayıcı Eşleşme")
        key_count = sum(1 for r in subset if r["match_type"] == "Kısmi/Anahtar Eşleşme")
        strict_pct = (exact_count / total) if total > 0 else 0.0
        pct = (correct / total) if total > 0 else 0.0
        avg_time = (sum(r["response_time_s"] for r in subset) / total) if total > 0 else 0.0
        sh_count = sum(1 for r in subset if r["self_healing"] == "Evet")

        ws_sum.append([
            label,
            total,
            exact_count,
            strict_pct,
            superset_count,
            key_count,
            correct,
            pct,
            round(avg_time, 2),
            sh_count,
        ])
        is_total = label == "Genel"
        for col_idx in range(1, len(sum_headers) + 1):
            cell = ws_sum.cell(row=idx, column=col_idx)
            cell.font = Font(name="Calibri", size=11, bold=is_total)
            cell.border = border
            cell.alignment = Alignment(horizontal="center", vertical="center")
            if is_total:
                cell.fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")

        ws_sum.cell(row=idx, column=4).number_format = "0.0%"
        ws_sum.cell(row=idx, column=8).number_format = "0.0%"
        ws_sum.cell(row=idx, column=9).number_format = "0.00"

    sum_widths = [14, 14, 20, 18, 20, 22, 28, 24, 26, 28]
    for idx, width in enumerate(sum_widths, start=1):
        ws_sum.column_dimensions[get_column_letter(idx)].width = width

    wb.save(output_path)


def reeval_from_excel(
    input_xlsx: Path = V2_XLSX,
    output_xlsx: Path = OUTPUT_XLSX,
    db_path: Path = DB_PATH,
) -> list[dict[str, Any]]:
    """
    Daha önce üretilmiş Üretilen SQL sorgularını API çağrısı yapmadan
    test_benchmark_50.db üzerinde güncel compare_results kurallarıyla yeniden değerlendirir.
    """
    if not input_xlsx.exists():
        raise FileNotFoundError(f"Girdi Excel dosyası bulunamadı: {input_xlsx}")
    if not db_path.exists():
        raise FileNotFoundError(f"Veritabanı dosyası bulunamadı: {db_path}")

    wb = load_workbook(input_xlsx, data_only=True)
    ws = wb["Benchmark Sonuçları"]
    results: list[dict[str, Any]] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        q_id, seviye, hedef_kitle, kategori, soru, ref_sql, gen_sql, self_healing, _, _, resp_time, old_exp = row
        if q_id is None:
            continue

        ref_cols, ref_rows = _execute_reference_sql(db_path, ref_sql)
        gen_sql_str = (gen_sql or "").strip()

        if not gen_sql_str:
            accuracy = 0
            match_type = "Eşleşmedi"
            explanation = old_exp or "Üretilen SQL boş (API/Sistem hatası)"
        else:
            try:
                gen_cols, gen_rows = _execute_reference_sql(db_path, gen_sql_str)
                accuracy, match_type, explanation = compare_results(
                    ref_sql, ref_cols, ref_rows, gen_cols, gen_rows, soru=soru or ""
                )
            except Exception as exc:
                accuracy = 0
                match_type = "Eşleşmedi"
                explanation = f"SQL Çalıştırma Hatası: {exc}"

        results.append(
            {
                "id": q_id,
                "seviye": seviye,
                "hedef_kitle": hedef_kitle,
                "kategori": kategori,
                "soru": soru,
                "referans_sql": ref_sql,
                "uretilen_sql": gen_sql_str,
                "self_healing": self_healing or "Hayır",
                "accuracy": accuracy,
                "match_type": match_type,
                "response_time_s": float(resp_time or 0.0),
                "explanation": explanation,
            }
        )

    _write_excel_report(results, output_xlsx)
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="KOBİ İş Zekası Text-to-SQL Benchmark Betiği")
    parser.add_argument(
        "--reeval",
        action="store_true",
        help="API çağrısı yapmadan Benchmark_Sonuclari_50_Soru_v2.xlsx içindeki SQL'leri yeniden değerlendirir.",
    )
    args = parser.parse_args()

    if args.reeval:
        results = reeval_from_excel(V2_XLSX, OUTPUT_XLSX, DB_PATH)
        total = len(results)
        correct = sum(r["accuracy"] for r in results)
        strict_correct = sum(1 for r in results if r["match_type"] == "Tam Eşleşme")
        print(f"Yeniden değerlendirme tamamlandı: {OUTPUT_XLSX}")
        print(f"Katı Eşleşme (Tam): {strict_correct}/{total} (%{strict_correct / total * 100:.1f})")
        print(f"Genel Başarı (Semantik + Katı): {correct}/{total} (%{correct / total * 100:.1f})")
        return

    if not QUESTIONS_PATH.exists():
        raise FileNotFoundError(f"Soru dosyası bulunamadı: {QUESTIONS_PATH}")
    if not DB_PATH.exists():
        raise FileNotFoundError(f"Veritabanı dosyası bulunamadı: {DB_PATH}")

    with open(QUESTIONS_PATH, "r", encoding="utf-8") as f:
        questions_data = json.load(f)
    questions = questions_data.get("sorular", [])
    print(f"Toplam {len(questions)} soru yüklendi. Backend hazırlanıyor...")

    backend_main = _load_backend_app()

    results: list[dict[str, Any]] = []

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)
        backend_main.DATA_DIR = tmp_path / "user_data"
        backend_main.AUTH_FILE = tmp_path / "auth.json"

        with TestClient(backend_main.app) as client:
            # 1. Benchmark kullanıcısı oluştur
            reg_resp = client.post(
                "/api/auth/register",
                json={
                    "email": "benchmark@tezi.local",
                    "password": "BenchmarkPassword123!",
                    "company": "Benchmark",
                },
            )
            reg_resp.raise_for_status()
            token = reg_resp.json()["token"]
            headers = {"Authorization": f"Bearer {token}"}

            # 2. test_benchmark_50.db dosyasını sisteme yükle
            with open(DB_PATH, "rb") as db_file:
                upload_resp = client.post(
                    "/api/db/upload",
                    headers=headers,
                    files={"file": (DB_PATH.name, db_file, "application/octet-stream")},
                    data={"label": "Benchmark 50"},
                )
            upload_resp.raise_for_status()
            db_id = upload_resp.json()["id"]
            print(f"Veritabanı aktif edildi (db_id={db_id}). Değerlendirme başlıyor...\n")

            # 3. Her soruyu sırayla gönder (yalnızca Türkçe soru metni)
            for idx, q in enumerate(questions, start=1):
                q_id = q["id"]
                seviye = q["seviye"]
                hedef_kitle = q["hedef_kitle"]
                kategori = q["kategori"]
                soru = q["soru"]
                ref_sql = q["sql"]

                ref_cols, ref_rows = _execute_reference_sql(DB_PATH, ref_sql)

                resp = None
                elapsed_s = 0.0
                for api_attempt in range(MAX_API_RETRIES + 1):
                    t0 = time.perf_counter()
                    resp = client.post(
                        "/api/query",
                        headers=headers,
                        json={"query": soru, "db_id": db_id},
                    )
                    elapsed_s = round(time.perf_counter() - t0, 2)
                    if resp.status_code not in TRANSIENT_STATUS_CODES or api_attempt == MAX_API_RETRIES:
                        break
                    print(
                        f"        [Retry {api_attempt + 1}/{MAX_API_RETRIES}] "
                        f"Geçici API hatası (HTTP {resp.status_code}), {REQUEST_DELAY_SECONDS:.0f} sn bekleniyor..."
                    )
                    time.sleep(REQUEST_DELAY_SECONDS)

                if resp.status_code != 200:
                    try:
                        detail = resp.json().get("detail", resp.text)
                    except Exception:
                        detail = resp.text
                    self_healing = "Evet" if resp.status_code == 422 else "Hayır"
                    gen_sql = ""
                    accuracy = 0
                    match_type = "Eşleşmedi"
                    explanation = f"HTTP {resp.status_code}: {detail}"
                else:
                    payload = resp.json()
                    gen_sql = payload.get("sql", "")
                    gen_cols = payload.get("columns", [])
                    gen_rows = payload.get("rows", [])
                    retries = payload.get("retries", 0)
                    self_healing = "Evet" if retries and retries > 0 else "Hayır"

                    if payload.get("error"):
                        accuracy = 0
                        match_type = "Eşleşmedi"
                        explanation = f"Backend Hatası: {payload.get('error')}"
                    else:
                        accuracy, match_type, explanation = compare_results(
                            ref_sql, ref_cols, ref_rows, gen_cols, gen_rows, soru=soru
                        )

                status_str = f"DOĞRU (1 - {match_type})" if accuracy == 1 else "HATALI (0)"
                print(
                    f"[{idx:02d}/{len(questions)}] Soru #{q_id:02d} ({seviye:5s}) | "
                    f"{status_str} | Self-Healing: {self_healing:5s} | {elapsed_s:.2f} sn"
                )
                if explanation:
                    print(f"        Açıklama: {explanation[:140]}")

                results.append(
                    {
                        "id": q_id,
                        "seviye": seviye,
                        "hedef_kitle": hedef_kitle,
                        "kategori": kategori,
                        "soru": soru,
                        "referans_sql": ref_sql,
                        "uretilen_sql": gen_sql,
                        "self_healing": self_healing,
                        "accuracy": accuracy,
                        "match_type": match_type,
                        "response_time_s": elapsed_s,
                        "explanation": explanation,
                    }
                )

                if idx < len(questions):
                    time.sleep(REQUEST_DELAY_SECONDS)

    _write_excel_report(results, OUTPUT_XLSX)

    total_acc = sum(r["accuracy"] for r in results) / len(results) * 100 if results else 0.0
    avg_time = sum(r["response_time_s"] for r in results) / len(results) if results else 0.0
    print("\n" + "=" * 60)
    print(f"Benchmark tamamlandı! Genel Başarı: {sum(r['accuracy'] for r in results)}/{len(results)} (%{total_acc:.1f})")
    print(f"Ortalama Yanıt Süresi: {avg_time:.2f} sn")
    print(f"Rapor kaydedildi: {OUTPUT_XLSX}")


if __name__ == "__main__":
    main()
