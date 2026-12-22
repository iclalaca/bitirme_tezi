// app/page.tsx
"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import QuickSuggestions from "@/components/QuickSuggestions";
import ResultDashboard from "@/components/ResultDashboard";
import HistoryPanel, { HistoryEntry } from "@/components/HistoryPanel";
import AuthPage from "@/components/AuthPage";
import { MockResponse } from "@/lib/mockData";
import { apiDbToSource, getDatabaseById, DatabaseSource } from "@/lib/databases";
import { loadDatabaseId, saveDatabaseId, clearDatabaseId } from "@/lib/session";
import {
  loadHistoryFromStore,
  saveHistoryToStore,
  deleteHistoryEntryFromStore,
  clearHistoryFromStore,
  sortHistoryEntries,
  isSameHistoryEntry,
} from "@/lib/historyStore";
import { useAuth } from "@/lib/authContext";
import {
  apiQuery,
  apiGetHistory,
  apiClearHistory,
  apiDeleteHistoryEntry,
  type ApiHistoryEntry,
  type ApiQueryResponse,
} from "@/lib/api";
import { Database, ArrowDown, History, Upload } from "lucide-react";

// ── Loading skeleton ───────────────────────────────────────────────
function LoadingSkeleton() {
  return (
    <div className="animate-fade-in space-y-5">
      <div className="h-12 w-full rounded-xl shimmer" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5 space-y-3">
          <div className="h-5 w-32 rounded shimmer" />
          <div className="h-4 w-full rounded shimmer" />
          <div className="h-4 w-full rounded shimmer" />
          <div className="h-4 w-4/5 rounded shimmer" />
          <div className="h-4 w-full rounded shimmer" />
          <div className="h-4 w-3/4 rounded shimmer" />
          <div className="h-4 w-full rounded shimmer" />
        </div>
        <div className="card p-5 space-y-3">
          <div className="h-5 w-28 rounded shimmer" />
          <div className="h-4 w-48 rounded shimmer" />
          <div className="h-56 w-full rounded-xl shimmer" />
        </div>
      </div>
      <div className="h-28 w-full rounded-2xl shimmer" />
      <div className="flex items-center justify-center gap-3 py-2">
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-2 w-2 rounded-full bg-blue-400 animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        <span className="text-sm text-slate-500">
          SQL oluşturuluyor · Veritabanı sorgulanıyor · Sonuçlar analiz ediliyor...
        </span>
      </div>
    </div>
  );
}

// ── Uygulama ilk yüklenirken (token kontrol ediliyor) ─────────────
function BootLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-3 w-3 rounded-full bg-blue-400 animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        <p className="text-sm text-slate-500">Oturum kontrol ediliyor...</p>
      </div>
    </div>
  );
}

// ── Veritabanı yok durumu ─────────────────────────────────────────
function NoDatabaseHero({ onUpload }: { onUpload?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-6 py-16 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-100 to-indigo-100 shadow-inner">
        <Database className="h-10 w-10 text-blue-600" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Veritabanı Yükleyin</h2>
        <p className="mt-2 max-w-lg text-sm text-slate-500">
          Sorgu yapabilmek için önce şirketinize ait bir SQLite (.db) dosyası yüklemeniz gerekiyor.
          Yüklenen veritabanı tamamen size özel ve izole bir şekilde saklanır.
        </p>
      </div>
      {onUpload && (
        <button
          onClick={onUpload}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-500/25 transition hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg active:scale-95"
        >
          <Upload className="h-4 w-4" />
          İlk Veritabanımı Yükle
        </button>
      )}
    </div>
  );
}

// ── Welcome hero (DB var ama sorgu yapılmadı) ──────────────────────
function WelcomeHero({ dbName }: { dbName: string }) {
  return (
    <div className="flex flex-col items-center gap-6 py-10 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-100 to-indigo-100 shadow-inner">
        <Database className="h-10 w-10 text-blue-600" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Hoş Geldiniz</h2>
        <p className="mt-2 max-w-lg text-sm text-slate-500">
          <span className="font-mono font-semibold text-blue-600">{dbName}</span> veritabanınıza
          bağlısınız. Türkçe doğal dilde sorunuzu yazın — sistem SQL&apos;i otomatik oluşturur ve
          sonucu analitik grafiklerle sunar.
        </p>
      </div>
      <div className="flex animate-bounce items-center gap-1.5 text-xs text-slate-400">
        <ArrowDown className="h-4 w-4" />
        Hızlı sorgu seçin veya sorunuzu yazın
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {[
          "🔒 Salt-Okunur Güvenlik",
          "🔄 Self-Healing SQL",
          "📊 Otomatik Grafik",
          "🤖 LLM Özet",
          "⚡ MCP Protokolü",
        ].map((f) => (
          <span
            key={f}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm"
          >
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}

function buildResponseFromApi(
  id: string,
  displayQuery: string,
  apiResp: ApiQueryResponse
): MockResponse {
  const cols = apiResp.columns.map((c) => ({
    key: c,
    label: c,
    type: "text" as const,
  }));

  const rows = apiResp.rows.map((row) => {
    const obj: Record<string, string | number> = {};
    apiResp.columns.forEach((col, i) => {
      const val = row[i];
      obj[col] = val === null ? "" : (val as string | number);
    });
    return obj;
  });

  const isNumericVal = (v: unknown) =>
    typeof v === "number"
      ? Number.isFinite(v)
      : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v));

  const isExcludedMetricCol = (colName: string) => {
    const trimmed = colName.trim();
    const lower = trimmed.toLowerCase();
    if (
      lower === "id" ||
      lower.endsWith("_id") ||
      trimmed.endsWith("ID") ||
      /^(urun|kategori|musteri|siparis|kullanici|bayi|magaza|sepet|odeme)id$/i.test(lower)
    ) {
      return true;
    }
    const statusCols = new Set([
      "aktifmi",
      "aktif",
      "durum",
      "status",
      "isactive",
      "is_active",
      "silindimi",
      "onaylimi",
    ]);
    return statusCols.has(lower) || /(?:Mi|Mu|Mı|Mü)$/.test(trimmed);
  };

  const isPreferredMetricCol = (colName: string) => {
    const lower = colName.trim().toLowerCase();
    const preferred = [
      "stokmiktari",
      "toplamsatis",
      "ciro",
      "iptalorani",
      "birimfiyat",
      "toplam",
      "miktar",
      "adet",
      "tutar",
      "fiyat",
      "gelir",
      "kar",
      "oran",
      "sayi",
      "sayisi",
      "count",
      "sum",
      "avg",
      "total",
      "revenue",
      "price",
      "stock",
      "amount",
    ];
    return preferred.some((kw) => lower === kw || lower.includes(kw));
  };

  const numericColIndices = apiResp.columns
    .map((_, idx) => idx)
    .filter((idx) => rows.some((r) => isNumericVal(Object.values(r)[idx])));

  const validMetricIndices = numericColIndices.filter(
    (idx) => !isExcludedMetricCol(apiResp.columns[idx])
  );

  const queryLower = displayQuery.toLocaleLowerCase("tr-TR");
  const queryMetricRules: Array<{ queryKeywords: string[]; colKeywords: string[] }> = [
    {
      queryKeywords: ["stok", "envanter", "depo"],
      colKeywords: ["stokmiktari", "stok", "stock"],
    },
    {
      queryKeywords: ["iptal", "iade", "oran"],
      colKeywords: ["iptalorani", "iptal", "oran", "rate", "ratio"],
    },
    {
      queryKeywords: ["ciro", "satış", "satis", "gelir", "kazanç", "kazanc", "hasılat", "hasilat"],
      colKeywords: ["toplamsatis", "ciro", "tutar", "gelir", "satirtoplami", "revenue", "total"],
    },
    {
      queryKeywords: ["fiyat", "ücret", "ucret", "maliyet"],
      colKeywords: ["birimfiyat", "fiyat", "price", "maliyet"],
    },
    {
      queryKeywords: ["adet", "miktar", "sayı", "sayi", "kaç", "kac", "sipariş", "siparis"],
      colKeywords: ["adet", "miktar", "sayi", "sayisi", "count", "amount"],
    },
  ];

  const findQueryMatchedMetricIdx = () => {
    for (const rule of queryMetricRules) {
      if (rule.queryKeywords.some((qk) => queryLower.includes(qk))) {
        const matched = validMetricIndices.find((idx) => {
          const colLower = apiResp.columns[idx].trim().toLocaleLowerCase("tr-TR");
          return rule.colKeywords.some((ck) => colLower === ck || colLower.includes(ck));
        });
        if (matched !== undefined) return matched;
      }
    }
    return undefined;
  };

  let valueColIdx =
    findQueryMatchedMetricIdx() ??
    validMetricIndices.find((idx) => isPreferredMetricCol(apiResp.columns[idx])) ??
    validMetricIndices[0] ??
    numericColIndices[0] ??
    -1;
  if (valueColIdx === -1) valueColIdx = Math.min(1, Math.max(0, apiResp.columns.length - 1));

  let labelColIdx = apiResp.columns.findIndex(
    (_, idx) => idx !== valueColIdx && rows.some((r) => !isNumericVal(Object.values(r)[idx]))
  );
  if (labelColIdx === -1 && apiResp.columns.length > 1) {
    labelColIdx = valueColIdx === 0 ? 1 : 0;
  }

  const chartData = rows.slice(0, 20).map((row, idx) => {
    const vals = Object.values(row);
    const rawLabel = labelColIdx >= 0 ? vals[labelColIdx] : null;
    const label =
      rawLabel !== null && rawLabel !== undefined && String(rawLabel).trim() !== ""
        ? String(rawLabel)
        : rows.length === 1
        ? apiResp.columns[valueColIdx] ?? "Sonuç"
        : `Satır ${idx + 1}`;
    const numVal = Number(vals[valueColIdx] ?? 0);
    return {
      name: label,
      value: Number.isFinite(numVal) ? numVal : 0,
    };
  });

  return {
    id,
    sql: apiResp.sql,
    executionTimeMs: apiResp.execution_ms,
    summary: apiResp.natural_summary || `${apiResp.row_count} kayıt döndü`,
    insight: apiResp.natural_summary,
    executiveSummaryItems: apiResp.natural_summary
      ? apiResp.natural_summary
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.length > 0)
      : [],
    naturalQuery: displayQuery,
    columns: cols,
    rows,
    chartData,
    chartTitle: displayQuery.slice(0, 50),
    chartType: "bar",
    xAxisKey: "name",
    valueKey: "value",
    valueLabel: apiResp.columns[valueColIdx] ?? "Değer",
  };
}

// ── Ana Sayfa ─────────────────────────────────────────────────────
export default function HomePage() {
  const { user, databases: apiDatabases, isLoading: authLoading, isAuthenticated } = useAuth();

  // API'den gelen DB'leri DatabaseSource formatına çevir
  const userDatabases: DatabaseSource[] = apiDatabases.map(apiDbToSource);

  // Aktif DB — kullanıcıya özel localStorage'dan başlar
  const [activeDatabaseId, setActiveDatabaseId] = useState<string | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // localStorage'dan aktif DB'yi yükle (user gelince)
  useEffect(() => {
    if (!user) return;
    if (userDatabases.length === 0) {
      setActiveDatabaseId(null);
      clearDatabaseId(user.id);
      return;
    }
    const firstDbId = userDatabases[0]?.id ?? null;
    const saved = loadDatabaseId(user.id, firstDbId ?? "");
    // Yüklenen DB, kullanıcının DB listesinde var mı?
    const valid = userDatabases.some((db) => db.id === saved) ? saved : firstDbId;
    setActiveDatabaseId(valid);
  // apiDatabases değişince de yeniden kontrol et
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, apiDatabases]);

  const activeDatabase = activeDatabaseId
    ? getDatabaseById(activeDatabaseId, userDatabases)
    : null;

  const selectDatabaseOnly = useCallback(
    (dbId: string | null) => {
      setActiveDatabaseId(dbId);
      if (user) {
        if (dbId) {
          saveDatabaseId(user.id, dbId);
        } else {
          clearDatabaseId(user.id);
        }
      }
    },
    [user]
  );

  // ── Sorgu state ────────────────────────────────────────────────
  const [query, setQuery]         = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult]       = useState<MockResponse | null>(null);
  const [activeId, setActiveId]   = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  // ── Kullanıcıya özel geçmiş ────────────────────────────────────
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const activeHistoryIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeHistoryIdRef.current = activeHistoryId;
  }, [activeHistoryId]);

  const resetToHome = useCallback(() => {
    setIsLoading(false);
    setResult(null);
    setLastQuery("");
    setActiveId(null);
    setActiveHistoryId(null);
    activeHistoryIdRef.current = null;
    setQuery("");
  }, []);

  const handleDatabaseChange = useCallback(
    (dbId: string | null) => {
      selectDatabaseOnly(dbId);
      resetToHome();
    },
    [selectDatabaseOnly, resetToHome]
  );

  // Kullanıcı değişince geçmişi yerel kalıcı depodan (IndexedDB/localStorage) ve backend'den yükleyip birleştir
  useEffect(() => {
    if (!user) { setHistory([]); return; }
    let active = true;
    setActiveHistoryId(null);

    (async () => {
      const localEntries = await loadHistoryFromStore(user.id);
      if (!active) return;
      if (localEntries.length > 0) {
        setHistory(localEntries);
      }

      try {
        const entries = await apiGetHistory();
        if (!active) return;

        const matchedLocalIds = new Set<string>();
        const fromBackend: HistoryEntry[] = entries.map((e: ApiHistoryEntry) => {
          const cachedMatch = localEntries.find((c) => isSameHistoryEntry(c, e));
          if (cachedMatch) {
            matchedLocalIds.add(cachedMatch.id);
            if (cachedMatch.result?.rows?.length > 0) {
              return {
                ...cachedMatch,
                id: e.id,
                databaseName: e.db_filename || cachedMatch.databaseName,
                timestamp: new Date(e.created_at),
              };
            }
          }
          return {
            id: e.id,
            query: e.query,
            mockId: e.db_id,
            databaseId: e.db_id,
            databaseName: e.db_filename,
            result: {
              id: e.id,
              sql: e.sql ?? "",
              executionTimeMs: 0,
              summary: e.summary || e.query || "Geçmiş Sorgu",
              insight: e.summary ?? "",
              naturalQuery: e.query,
              columns: [],
              rows: [],
              chartData: [],
              chartTitle: "",
              chartType: "bar" as const,
              xAxisKey: "",
              valueKey: "",
            },
            timestamp: new Date(e.created_at),
          };
        });

        // Backend'de olmayan (ör. deploy/push/restart sonrası sunucudan silinmiş) yerel kayıtları ASLA silme
        const localOnly = localEntries.filter((c) => !matchedLocalIds.has(c.id));
        const merged = sortHistoryEntries([...fromBackend, ...localOnly]);

        setHistory(merged);
        await saveHistoryToStore(user.id, merged);
      } catch {
        // Backend erişilemiyorsa yerel kalıcı depoyu koru
        if (active) setHistory(localEntries);
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  const genId = () => `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const addToHistory = useCallback(
    (queryText: string, mockId: string, response: MockResponse, databaseId: string) => {
      if (!user) return;
      const dbFilename = userDatabases.find((d) => d.id === databaseId)?.filename;
      const trimmedResponse: MockResponse = {
        ...response,
        rows: response.rows.slice(0, 100),
      };
      const entry: HistoryEntry = {
        id: genId(),
        query: queryText,
        mockId,
        databaseId,
        databaseName: dbFilename,
        result: trimmedResponse,
        timestamp: new Date(),
      };
      setHistory((prev) => {
        const updated = [entry, ...prev];
        void saveHistoryToStore(user.id, updated);
        return updated;
      });
      setActiveHistoryId(entry.id);
    },
    [user, userDatabases]
  );

  const runQuery = useCallback(
    async (mockId: string, displayQuery: string, quickSuggestionId?: string) => {
      if (!activeDatabaseId) return;
      setIsLoading(true);
      setResult(null);
      setLastQuery(displayQuery);
      setActiveId(mockId);
      setActiveHistoryId(null);

      try {
        const apiResp = await apiQuery(displayQuery, activeDatabaseId, quickSuggestionId);
        const response = buildResponseFromApi(mockId, displayQuery, apiResp);

        setResult(response);
        addToHistory(displayQuery, mockId, response, activeDatabaseId);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Sorgu başarısız oldu.";
        // Hata durumunda kullanıcıya göstermek için minimal bir response oluştur
        const errResponse: MockResponse = {
          id: mockId,
          sql: `-- Hata: ${msg}`,
          executionTimeMs: 0,
          summary: `Hata: ${msg}`,
          insight: msg,
          columns: [],
          rows: [],
          chartData: [],
          chartTitle: "",
          chartType: "bar",
          xAxisKey: "",
          valueKey: "",
          isError: true,
          error: msg,
        };
        setResult(errResponse);
      } finally {
        setIsLoading(false);
      }
    },
    [addToHistory, activeDatabaseId]
  );

  const handleSubmit = () => {
    if (!query.trim() || isLoading) return;
    // Gerçek API — manuel serbest metin sorgularda Text-to-SQL + Self-Healing akışı çalışır
    runQuery("user-query", query);
  };

  const handleSuggestionSelect = (id: string, label: string) => {
    setQuery(label);
    runQuery(id, label, id);
  };

  const handleHistorySelect = (entry: HistoryEntry) => {
    setResult(entry.result);
    setLastQuery(entry.query);
    setActiveId(entry.mockId);
    setActiveHistoryId(entry.id);
    activeHistoryIdRef.current = entry.id;
    setQuery(entry.query);
    // Geçmişteki DB, kullanıcı listesinde var mı kontrol et
    const hasEntryDb = userDatabases.some((db) => db.id === entry.databaseId);
    if (hasEntryDb) {
      selectDatabaseOnly(entry.databaseId);
    }
    setIsLoading(false);
    setHistoryOpen(false);

    // Eski/eksik kayıtta rows boşsa veya eksikse arka planda sorguyu çalıştırıp tablo ve grafiği doldur
    const targetDbId = (hasEntryDb ? entry.databaseId : activeDatabaseId) || entry.databaseId;
    const queryToRun = entry.query || entry.result?.sql;
    const isRowsEmpty = !entry.result?.rows || entry.result.rows.length === 0;
    if (isRowsEmpty && !entry.result?.isError && targetDbId && queryToRun) {
      apiQuery(queryToRun, targetDbId)
        .then((apiResp) => {
          const built = buildResponseFromApi(entry.mockId, entry.query || queryToRun, apiResp);
          const mergedResult: MockResponse = {
            ...built,
            summary: entry.result.summary || built.summary,
            insight: entry.result.insight || built.insight,
            executiveSummaryItems:
              entry.result.executiveSummaryItems && entry.result.executiveSummaryItems.length > 0
                ? entry.result.executiveSummaryItems
                : built.executiveSummaryItems,
          };

          if (activeHistoryIdRef.current === entry.id) {
            setResult(mergedResult);
          }

          if (user) {
            const trimmedForStorage: MockResponse = {
              ...mergedResult,
              rows: mergedResult.rows.slice(0, 100),
            };
            setHistory((prev) => {
              const updated = prev.map((item) =>
                item.id === entry.id ? { ...item, result: trimmedForStorage } : item
              );
              void saveHistoryToStore(user.id, updated);
              return updated;
            });
          }
        })
        .catch(() => {
          // Arka plan yenilemesi başarısız olursa mevcut özet görünümünü koru
        });
    }
  };

  const handleHistoryDelete = (entry: HistoryEntry) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== entry.id);
      if (user) {
        void saveHistoryToStore(user.id, updated);
      }
      return updated;
    });
    if (user) {
      void deleteHistoryEntryFromStore(user.id, entry.id);
    }
    if (activeHistoryId === entry.id) {
      setActiveHistoryId(null);
      activeHistoryIdRef.current = null;
    }
    // Backend'deki kaydı da sil (yerel-only veya bulunamayan kayıtlar için sessizce geç)
    apiDeleteHistoryEntry(entry.id).catch(() => {});
  };

  const handleHistoryClear = () => {
    setHistory([]);
    setActiveHistoryId(null);
    activeHistoryIdRef.current = null;
    if (user) {
      void clearHistoryFromStore(user.id);
    }
    // Backend'deki geçmişi de temizle (hata olursa sessizce geç)
    apiClearHistory().catch(() => {});
  };

  const handleDatabaseDeleted = useCallback(
    (deletedDb: DatabaseSource) => {
      let clearedActiveHistory = false;
      setHistory((prev) => {
        const updated = prev.filter((item) => {
          const matches =
            item.databaseId === deletedDb.id ||
            (Boolean(deletedDb.filename) && item.databaseName === deletedDb.filename);
          if (matches && item.id === activeHistoryIdRef.current) {
            clearedActiveHistory = true;
          }
          return !matches;
        });
        if (user) {
          void saveHistoryToStore(user.id, updated);
        }
        return updated;
      });

      if (clearedActiveHistory) {
        setActiveHistoryId(null);
        activeHistoryIdRef.current = null;
      }

      if (deletedDb.id === activeDatabaseId || clearedActiveHistory) {
        setResult(null);
        setLastQuery("");
        setActiveId(null);
      }
    },
    [user, activeDatabaseId]
  );

  // ── Render koşulları ────────────────────────────────────────────

  // 1. Token kontrol ediliyor
  if (authLoading) return <BootLoader />;

  // 2. Giriş yapılmamış → Auth sayfası
  if (!isAuthenticated) return <AuthPage />;

  // ── Panel ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--color-paper)]">
      <Header
        databases={userDatabases}
        activeDatabaseId={activeDatabaseId}
        onDatabaseChange={handleDatabaseChange}
        onDatabaseDeleted={handleDatabaseDeleted}
        onResetToHome={resetToHome}
        uploadOpen={uploadModalOpen}
        onUploadOpenChange={setUploadModalOpen}
      />

      <div className="flex">
        {/* History sidebar */}
        <HistoryPanel
          entries={history}
          activeEntryId={activeHistoryId}
          isOpen={historyOpen}
          onSelect={handleHistorySelect}
          onDelete={handleHistoryDelete}
          onClear={handleHistoryClear}
          onClose={() => setHistoryOpen(false)}
          userName={user?.company ?? ""}
          userAvatar="🏢"
          userDatabases={userDatabases}
        />

        {/* Ana içerik */}
        <main className="flex-1 min-w-0 mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="space-y-8">

            {/* Mobil geçmiş toggle */}
            <button
              onClick={() => setHistoryOpen(true)}
              className="no-print flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-blue-300 hover:shadow lg:hidden"
            >
              <History className="h-4 w-4 text-blue-500" />
              Sorgu Geçmişi
              {history.length > 0 && (
                <span className="ml-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-100 px-1.5 text-[10px] font-bold text-blue-700">
                  {history.length}
                </span>
              )}
            </button>

            {/* DB yok durumu */}
            {userDatabases.length === 0 || !activeDatabase ? (
              <NoDatabaseHero onUpload={() => setUploadModalOpen(true)} />
            ) : (
              <>
                {/* Arama */}
                <section className="no-print card p-6 sm:p-8">
                  <SearchBar
                    value={query}
                    onChange={setQuery}
                    onSubmit={handleSubmit}
                    isLoading={isLoading}
                    activeDatabaseName={activeDatabase.filename}
                  />
                </section>

                {/* Hızlı sorgular */}
                <section className="no-print">
                  <QuickSuggestions
                    onSelect={handleSuggestionSelect}
                    suggestions={activeDatabase.quickSuggestions}
                    activeId={activeId}
                    disabled={isLoading}
                  />
                </section>

                {/* Sonuçlar */}
                <section>
                  {isLoading ? (
                    <LoadingSkeleton />
                  ) : result ? (
                    <div className="space-y-3">
                      <div
                        className="no-print flex flex-wrap items-center gap-2 rounded-lg border px-4 py-3 shadow-sm"
                        style={{
                          backgroundColor: "var(--color-accent)",
                          borderColor: "var(--color-accent-edge)",
                        }}
                      >
                        <span className="text-blue-200 text-sm">💬 Sorgu:</span>
                        <span className="flex-1 text-sm font-semibold text-white truncate">
                          &ldquo;{lastQuery}&rdquo;
                        </span>
                        <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 font-mono text-xs font-medium text-white">
                          {activeDatabase.filename}
                        </span>
                      </div>
                      <ResultDashboard
                        result={result}
                        databaseFilename={activeDatabase.filename}
                        companyName={user?.company ?? ""}
                      />
                    </div>
                  ) : (
                    <WelcomeHero dbName={activeDatabase.filename} />
                  )}
                </section>
              </>
            )}

          </div>
        </main>
      </div>

      <footer className="mt-16 border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-center">
            <p className="text-xs text-slate-400">
              YBS Lisans Bitirme Tezi · MCP Destekli Self-Healing Text-to-SQL İş Zekası Motoru
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
