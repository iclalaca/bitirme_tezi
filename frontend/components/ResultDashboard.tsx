// components/ResultDashboard.tsx
"use client";

import React, { useState, useRef, useCallback } from "react";
import { MockResponse } from "@/lib/mockData";
import DataTable from "./DataTable";
import AnalyticsChart from "./AnalyticsChart";
import {
  CheckCircle2,
  AlertCircle,
  Code2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Copy,
  Check,
  Printer,
  Bot,
  Lightbulb,
} from "lucide-react";

interface ResultDashboardProps {
  result: MockResponse;
  databaseFilename: string;
  companyName?: string;
}

// ── Yönetici Özeti maddelerini parçala ─────────────────────────────
function parseExecutiveSummaryItems(result: MockResponse): string[] {
  // Önce varsa önceden ayrıştırılmış listeyi kullan
  if (result.executiveSummaryItems && result.executiveSummaryItems.length > 0) {
    return result.executiveSummaryItems;
  }
  // Yoksa insight/summary'den "• " ile başlayan satırları çek
  const raw = result.insight || result.summary || "";
  if (!raw) return [];
  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  return lines;
}

// ── Rapor tablosu özeti (ilk 5 satır, max 4 sütun) ─────────────────
function buildTablePreview(result: MockResponse): string {
  if (!result.columns.length || !result.rows.length) return "Veri yok.";
  const cols = result.columns.slice(0, 4).map((c) => c.label);
  const header = cols.join(" | ");
  const sep = cols.map(() => "---").join(" | ");
  const dataRows = result.rows.slice(0, 5).map((row) =>
    result.columns
      .slice(0, 4)
      .map((c) => String(row[c.key] ?? ""))
      .join(" | ")
  );
  return [header, sep, ...dataRows].join("\n");
}

// ── Yazdırma / PDF için dinamik sayfa başlığı oluştur ─────────────────
const DEFAULT_DOCUMENT_TITLE = "KOBİ İş Zekası & Karar Destek Paneli";

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: "c",
  Ç: "C",
  ğ: "g",
  Ğ: "G",
  ı: "i",
  İ: "I",
  ö: "o",
  Ö: "O",
  ş: "s",
  Ş: "S",
  ü: "u",
  Ü: "U",
};

function transliterateTurkish(text: string): string {
  return text.replace(
    /[çÇğĞıİöÖşŞüÜ]/g,
    (ch) => TURKISH_CHAR_MAP[ch] ?? ch
  );
}

function formatDatabaseNameForTitle(databaseFilename?: string): string {
  const withoutExt = (databaseFilename || "").trim().replace(/\.[^/.]+$/, "");
  const cleaned = transliterateTurkish(withoutExt)
    .replace(/[\\/:*?"<>|]+/g, "_")
    .trim();
  return cleaned || "Veritabani";
}

function extractFirstFourWords(query?: string): string {
  const raw = (query || "").trim();
  if (!raw) return "Analiz";

  const words = transliterateTurkish(raw)
    .replace(/[^a-zA-Z0-9\s]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);

  return words.join(" ") || "Analiz";
}

function buildPrintReportTitle(databaseFilename?: string, query?: string): string {
  const dbName = formatDatabaseNameForTitle(databaseFilename);
  const querySummary = extractFirstFourWords(query);
  return `${dbName} - ${querySummary}`;
}

export default function ResultDashboard({
  result,
  databaseFilename,
  companyName = "",
}: ResultDashboardProps) {
  const [showSql, setShowSql] = useState(false);
  const [copied, setCopied] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const isError = Boolean(result.isError || result.error);

  const summaryItems = parseExecutiveSummaryItems(result);

  // ── Raporu panoya kopyala ─────────────────────────────────────────
  const handleCopyReport = useCallback(() => {
    const now = new Date().toLocaleString("tr-TR");
    const tablePreview = buildTablePreview(result);
    const summaryText =
      summaryItems.length > 0
        ? summaryItems.join("\n")
        : result.insight || result.summary || "Özet bulunmuyor.";

    const reportText = [
      "════════════════════════════════════════",
      "       YÖNETİCİ RAPORU",
      "════════════════════════════════════════",
      companyName ? `Şirket      : ${companyName}` : "",
      `Veritabanı  : ${databaseFilename}`,
      `Tarih       : ${now}`,
      "────────────────────────────────────────",
      "SORULAN SORU:",
      result.naturalQuery || "(Sorgu bilgisi yok)",
      "────────────────────────────────────────",
      "AI YÖNETİCİ YORUMU:",
      summaryText,
      "────────────────────────────────────────",
      "ÖZET VERİ TABLOSU:",
      tablePreview,
      "════════════════════════════════════════",
    ]
      .filter((l) => l !== "")
      .join("\n");

    navigator.clipboard
      .writeText(reportText)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {
        // Clipboard API yoksa fallback
        const ta = document.createElement("textarea");
        ta.value = reportText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      });
  }, [result, databaseFilename, companyName, summaryItems]);

  // ── Yazdır / PDF ──────────────────────────────────────────────────
  const handlePrint = useCallback(() => {
    const previousTitle = document.title || DEFAULT_DOCUMENT_TITLE;
    document.title = buildPrintReportTitle(databaseFilename, result.naturalQuery);

    let restored = false;
    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
      window.clearTimeout(fallbackTimer);
    };

    const fallbackTimer = window.setTimeout(restoreTitle, 3000);
    window.addEventListener("afterprint", restoreTitle, { once: true });
    window.print();
  }, [databaseFilename, result.naturalQuery]);

  // ── Hata durumu ───────────────────────────────────────────────────
  if (isError) {
    const errorMessage =
      result.error || result.insight || result.summary || "Sorgu çalıştırılamadı.";

    return (
      <div className="animate-slide-up space-y-5">
        {/* ── Error Status bar ──────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            <span className="text-sm font-semibold text-rose-800">
              Sorgu Başarısız
            </span>
          </div>
          <span className="text-rose-200">|</span>
          <div className="flex items-center gap-1.5 text-xs text-rose-700">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {result.executionTimeMs > 0
                ? `${result.executionTimeMs} ms`
                : "Tamamlanamadı"}
            </span>
          </div>
          <span className="text-rose-200">|</span>
          <span className="flex items-center gap-1 text-xs text-rose-700">
            <Database className="h-3.5 w-3.5" />
            <span className="font-mono">{databaseFilename}</span>
          </span>

          {result.sql && (
            <button
              onClick={() => setShowSql((p) => !p)}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 shadow-sm transition hover:bg-rose-50/80"
            >
              <Code2 className="h-3.5 w-3.5 text-rose-600" />
              SQL&nbsp;{showSql ? "Gizle" : "Görüntüle"}
              {showSql ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {showSql && result.sql && (
          <div className="animate-fade-in overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-700 px-4 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
              <span className="ml-2 text-xs text-slate-400">hata_kaydi.sql</span>
            </div>
            <pre className="sql-code overflow-x-auto p-4 text-rose-400">
              {result.sql}
            </pre>
          </div>
        )}

        <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900">Hata Detayı</h3>
              <p className="text-sm leading-relaxed text-rose-700 font-mono bg-rose-50/70 p-3 rounded-lg border border-rose-100 break-words">
                {errorMessage}
              </p>
              <div className="pt-2 text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">Öneriler:</p>
                <ul className="list-disc list-inside space-y-0.5 text-slate-600">
                  <li>Sorgunuzun seçili veritabanındaki tablolarla ilişkili olduğundan emin olun.</li>
                  <li>Sorunuzu daha sade ve belirgin anahtar kelimelerle ifade etmeyi deneyin.</li>
                  <li>
                    Gemini API anahtarının backend ortamında{" "}
                    <code className="bg-slate-100 px-1 py-0.5 rounded">GEMINI_API_KEY</code>{" "}
                    olarak tanımlı olduğundan emin olun.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Başarılı sonuç ────────────────────────────────────────────────
  return (
    <>
      {/* ════════════════════════════════════════════════════════════
          YAZICI / PDF GÖRÜNÜMÜ  (sadece @media print aktifken görünür)
          ════════════════════════════════════════════════════════════ */}
      <div className="print-only" ref={printRef}>
        <div className="print-report">
          {/* Başlık */}
          <div className="print-header">
            <div className="print-logo">📊</div>
            <div>
              <h1 className="print-title">Yönetici Raporu</h1>
              {companyName && <p className="print-company">{companyName}</p>}
            </div>
            <div className="print-meta">
              <p>
                <strong>Veritabanı:</strong> {databaseFilename}
              </p>
              <p>
                <strong>Tarih:</strong>{" "}
                {new Date().toLocaleString("tr-TR")}
              </p>
            </div>
          </div>

          {/* Soru */}
          {result.naturalQuery && (
            <div className="print-section">
              <h2 className="print-section-title">Sorulan Soru</h2>
              <p className="print-question">&ldquo;{result.naturalQuery}&rdquo;</p>
            </div>
          )}

          {/* Yönetici Özeti */}
          {summaryItems.length > 0 && (
            <div className="print-section">
              <h2 className="print-section-title">🤖 AI Yönetici Özeti</h2>
              <ul className="print-summary-list">
                {summaryItems.map((item, i) => (
                  <li key={i}>{item.replace(/^•\s*/, "")}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Grafik */}
          {result.chartData && result.chartData.length > 0 && (
            <div className="print-section">
              <h2 className="print-section-title">📈 Analitik Grafik</h2>
              <div
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  background: "#ffffff",
                }}
              >
                <AnalyticsChart
                  data={result.chartData}
                  title={result.chartTitle}
                  chartType={result.chartType}
                  xAxisKey={result.xAxisKey}
                  valueKey={result.valueKey}
                  valueLabel={result.valueLabel}
                  fixedWidth={640}
                  fixedHeight={220}
                />
              </div>
            </div>
          )}

          {/* Tablo */}
          {result.columns.length > 0 && result.rows.length > 0 && (
            <div className="print-section">
              <h2 className="print-section-title">Sorgu Sonuç Tablosu</h2>
              <table className="print-table">
                <thead>
                  <tr>
                    {result.columns.map((c) => (
                      <th key={c.key}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, 50).map((row, ri) => (
                    <tr key={ri}>
                      {result.columns.map((c) => (
                        <td key={c.key}>{String(row[c.key] ?? "")}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.rows.length > 50 && (
                <p className="print-note">
                  * Raporda ilk 50 kayıt gösterilmektedir. Toplam: {result.rows.length} kayıt.
                </p>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="print-footer">
            <p>
              YBS Lisans Bitirme Tezi · MCP Destekli Self-Healing Text-to-SQL İş Zekası
              Motoru
            </p>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════
          EKRAN GÖRÜNÜMÜ  (yazıcıda gizlenir)
          ════════════════════════════════════════════════════════════ */}
      <div className="animate-slide-up space-y-5 no-print">
        {/* ── Üst buton grubu: Rapor İndir + Raporu Kopyala ──── */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Rapor İndir (PDF / Yazdır) */}
          <button
            onClick={handlePrint}
            className="cobalt-key flex items-center gap-1.5 px-3 py-2 text-xs font-medium hover:text-[var(--color-accent)]"
            title="Sayfayı PDF olarak kaydet veya yazdır"
          >
            <Printer className="h-3.5 w-3.5" />
            Rapor İndir (PDF / Yazdır)
          </button>

          {/* Raporu Kopyala */}
          <button
            onClick={handleCopyReport}
            className={`cobalt-key flex items-center gap-1.5 px-3 py-2 text-xs font-medium ${
              copied
                ? "!border-emerald-300 !bg-emerald-50 !text-emerald-700"
                : "hover:text-[var(--color-accent)]"
            }`}
            title="Yönetici raporunu panoya kopyala"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Kopyalandı!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Raporu Kopyala
              </>
            )}
          </button>
        </div>

        {/* ── Status bar ─────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-semibold text-emerald-800">
              Sorgu Başarılı
            </span>
          </div>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            <span>{result.executionTimeMs} ms</span>
          </div>
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-500">
            {result.rows.length} satır döndü
          </span>
          <span className="text-slate-300">|</span>
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Database className="h-3.5 w-3.5" />
            <span className="font-mono">{databaseFilename}</span>
          </span>

          {/* SQL toggle */}
          <button
            onClick={() => setShowSql((p) => !p)}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            <Code2 className="h-3.5 w-3.5 text-blue-500" />
            SQL&nbsp;{showSql ? "Gizle" : "Görüntüle"}
            {showSql ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* ── SQL Block ──────────────────────────────────────── */}
        {showSql && (
          <div className="animate-fade-in overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-700 px-4 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
              <span className="ml-2 text-xs text-slate-400">generated.sql</span>
            </div>
            <pre className="sql-code overflow-x-auto p-4 text-emerald-400">
              {result.sql}
            </pre>
          </div>
        )}

        {/* ── Sonuç grid: Tablo + Grafik ─────────────────────── */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <DataTable columns={result.columns} rows={result.rows} />
          </div>
          <div className="card p-5">
            <AnalyticsChart
              data={result.chartData}
              title={result.chartTitle}
              chartType={result.chartType}
              xAxisKey={result.xAxisKey}
              valueKey={result.valueKey}
              valueLabel={result.valueLabel}
            />
          </div>
        </div>

        {/* ── AI Yönetici Özeti Kartı ────────────────────────── */}
        <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-5">
          {/* Dekoratif blob */}
          <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-blue-200/40 blur-2xl" />

          <div className="relative">
            {/* Başlık satırı */}
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md shadow-blue-500/25">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <div className="flex flex-1 items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-semibold text-slate-800">
                  AI Yönetici Özeti
                </span>
                <span className="ml-auto rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-500 shadow-sm">
                  ⏱ {result.executionTimeMs} ms
                </span>
              </div>
            </div>

            {/* Maddeler */}
            {summaryItems.length > 0 ? (
              <ul className="space-y-2">
                {summaryItems.map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg bg-white/60 px-3 py-2 text-sm leading-relaxed text-slate-700 shadow-sm"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                      {i + 1}
                    </span>
                    <span>{item.replace(/^•\s*/, "")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm leading-relaxed text-slate-700">
                {result.insight || result.summary || "Özet oluşturuluyor..."}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
