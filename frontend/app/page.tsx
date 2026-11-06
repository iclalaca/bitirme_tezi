// app/page.tsx
"use client";

import React, { useState, useCallback } from "react";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import QuickSuggestions from "@/components/QuickSuggestions";
import ResultDashboard from "@/components/ResultDashboard";
import HistoryPanel, { HistoryEntry } from "@/components/HistoryPanel";
import { MOCK_RESPONSES, MockResponse } from "@/lib/mockData";
import { getDatabaseById, getDatabasesForUser } from "@/lib/databases";
import { DEFAULT_USER_ID, getUserById, MockUser } from "@/lib/users";
import {
  loadUserId,
  saveUserId,
  loadDatabaseId,
  saveDatabaseId,
  loadHistory,
  saveHistory,
  clearHistory,
} from "@/lib/session";
import { Database, ArrowDown, History } from "lucide-react";

// ── Loading skeleton ───────────────────────────────────────────────
function LoadingSkeleton() {
  return (
    <div className="animate-fade-in space-y-5">
      {/* Status bar shimmer */}
      <div className="h-12 w-full rounded-xl shimmer" />

      {/* Grid shimmer */}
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

      {/* Summary shimmer */}
      <div className="h-28 w-full rounded-2xl shimmer" />

      {/* Loading message */}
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

// ── Welcome hero ──────────────────────────────────────────────────
function WelcomeHero() {
  return (
    <div className="flex flex-col items-center gap-6 py-10 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-100 to-indigo-100 shadow-inner">
        <Database className="h-10 w-10 text-blue-600" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-slate-800">
          Hoş Geldiniz
        </h2>
        <p className="mt-2 max-w-lg text-sm text-slate-500">
          Yukarıdaki arama kutusuna Türkçe doğal dilde sorunuzu yazın veya
          hazır sorgulardan birini seçin. Sistem SQL&#39;i otomatik oluşturur ve sonucu
          analitik grafiklerle sunar.
        </p>
      </div>
      <div className="flex animate-bounce items-center gap-1.5 text-xs text-slate-400">
        <ArrowDown className="h-4 w-4" />
        Hızlı sorgu seçin veya sorunuzu yazın
      </div>

      {/* Feature pills */}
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

// ── Main Page ─────────────────────────────────────────────────────
export default function HomePage() {
  const [query, setQuery]         = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult]       = useState<MockResponse | null>(null);
  const [activeId, setActiveId]   = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  // ── Oturum / Kullanıcı state'i — localStorage'dan başlatılır ──────
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadUserId(DEFAULT_USER_ID)
  );
  const activeUser = getUserById(activeUserId);

  // Aktif kullanıcının yetkili DB listesi
  const allowedDatabases = getDatabasesForUser(activeUser.allowedDatabaseIds);

  // Aktif DB — kullanıcı bazlı localStorage'dan gelir
  const [activeDatabaseId, setActiveDatabaseId] = useState<string>(() => {
    const saved = loadDatabaseId(activeUserId, activeUser.defaultDatabaseId);
    // Kaydedilen DB, bu kullanıcı için yetkili mi?
    return activeUser.allowedDatabaseIds.includes(saved)
      ? saved
      : activeUser.defaultDatabaseId;
  });
  const activeDatabase = getDatabaseById(activeDatabaseId);

  // Kullanıcıya özel geçmiş — localStorage'dan gelir
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadHistory(activeUserId)
  );
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  // ── Kullanıcı değiştiğinde oturumu sıfırla ────────────────────────
  const handleUserChange = useCallback((user: MockUser) => {
    // Yeni kullanıcının geçmişini ve DB tercihini localStorage'dan yükle
    const savedDb = loadDatabaseId(user.id, user.defaultDatabaseId);
    const resolvedDb = user.allowedDatabaseIds.includes(savedDb)
      ? savedDb
      : user.defaultDatabaseId;

    setActiveUserId(user.id);
    setActiveDatabaseId(resolvedDb);
    setHistory(loadHistory(user.id));
    setActiveHistoryId(null);
    setResult(null);
    setLastQuery("");
    setActiveId(null);
    setQuery("");

    saveUserId(user.id);
  }, []);

  // ── DB değişince kaydet ───────────────────────────────────────────
  const handleDatabaseChange = useCallback(
    (dbId: string) => {
      setActiveDatabaseId(dbId);
      saveDatabaseId(activeUserId, dbId);
    },
    [activeUserId]
  );

  /** Generate a unique ID for each history entry */
  const genId = () => `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  /** Add an entry to history (newest first) */
  const addToHistory = useCallback(
    (queryText: string, mockId: string, response: MockResponse, databaseId: string) => {
      const entry: HistoryEntry = {
        id: genId(),
        query: queryText,
        mockId,
        databaseId,
        result: response,
        timestamp: new Date(),
      };
      setHistory((prev) => {
        const updated = [entry, ...prev];
        saveHistory(activeUserId, updated);
        return updated;
      });
      setActiveHistoryId(entry.id);
    },
    [activeUserId]
  );

  // Simulate async API call
  const runQuery = useCallback(
    (mockId: string, displayQuery: string) => {
      setIsLoading(true);
      setResult(null);
      setLastQuery(displayQuery);
      setActiveId(mockId);
      setActiveHistoryId(null);

      const delay = 1200 + Math.random() * 600;
      setTimeout(() => {
        const response = MOCK_RESPONSES[mockId] ?? MOCK_RESPONSES["generic"];
        setResult(response);
        setIsLoading(false);
        addToHistory(displayQuery, mockId, response, activeDatabaseId);
      }, delay);
    },
    [addToHistory, activeDatabaseId]
  );

  // Search bar submit
  const handleSubmit = () => {
    if (!query.trim() || isLoading) return;
    const q = query.toLowerCase();
    let mockId = "generic";
    if (q.includes("satan") || q.includes("ürün") || q.includes("ciro"))        mockId = "top-products";
    else if (q.includes("stok") || q.includes("azal") || q.includes("kritik"))  mockId = "low-stock";
    else if (q.includes("aylık") || q.includes("ay") || q.includes("2024"))     mockId = "monthly-revenue";
    else if (q.includes("bölge") || q.includes("il") || q.includes("şehir") && q.includes("satış")) mockId = "regional-sales";
    else if (q.includes("iptal") || q.includes("cancel"))                        mockId = "cancelled-orders";

    runQuery(mockId, query);
  };

  // Suggestion card click
  const handleSuggestionSelect = (id: string, label: string) => {
    setQuery(label);
    runQuery(id, label);
  };

  // History: restore a past result
  const handleHistorySelect = (entry: HistoryEntry) => {
    setResult(entry.result);
    setLastQuery(entry.query);
    setActiveId(entry.mockId);
    setActiveHistoryId(entry.id);
    setQuery(entry.query);
    // Geçmişteki DB, bu kullanıcı için yetkili mi kontrol et
    if (activeUser.allowedDatabaseIds.includes(entry.databaseId)) {
      handleDatabaseChange(entry.databaseId);
    }
    setIsLoading(false);
    // Close sidebar on mobile
    setHistoryOpen(false);
  };

  // History: clear all (kullanıcıya özel localStorage'ı da temizler)
  const handleHistoryClear = () => {
    setHistory([]);
    setActiveHistoryId(null);
    clearHistory(activeUserId);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <Header
        databases={allowedDatabases}
        activeDatabaseId={activeDatabaseId}
        onDatabaseChange={handleDatabaseChange}
        activeUserId={activeUserId}
        onUserChange={handleUserChange}
      />

      {/* Body: Sidebar + Main */}
      <div className="flex">
        {/* ── History sidebar ────────────────────────────────── */}
        <HistoryPanel
          entries={history}
          activeEntryId={activeHistoryId}
          isOpen={historyOpen}
          onSelect={handleHistorySelect}
          onClear={handleHistoryClear}
          onClose={() => setHistoryOpen(false)}
          userName={activeUser.name}
          userAvatar={activeUser.avatar}
        />

        {/* ── Main content ───────────────────────────────────── */}
        <main className="flex-1 min-w-0 mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="space-y-8">

            {/* ── Mobile history toggle ─────────────────────── */}
            <button
              onClick={() => setHistoryOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-blue-300 hover:shadow lg:hidden"
            >
              <History className="h-4 w-4 text-blue-500" />
              Sorgu Geçmişi
              {history.length > 0 && (
                <span className="ml-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-100 px-1.5 text-[10px] font-bold text-blue-700">
                  {history.length}
                </span>
              )}
            </button>

            {/* ── Search section ─────────────────────────────── */}
            <section className="card p-6 sm:p-8">
              <SearchBar
                value={query}
                onChange={setQuery}
                onSubmit={handleSubmit}
                isLoading={isLoading}
                activeDatabaseName={activeDatabase.filename}
              />
            </section>

            {/* ── Quick suggestions ──────────────────────────── */}
            <section>
              <QuickSuggestions
                onSelect={handleSuggestionSelect}
                activeId={activeId}
                disabled={isLoading}
              />
            </section>

            {/* ── Results area ───────────────────────────────── */}
            <section>
              {isLoading ? (
                <LoadingSkeleton />
              ) : result ? (
                <div className="space-y-3">
                  {/* Query echo */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 shadow-md shadow-blue-500/20">
                    <span className="text-blue-200 text-sm">💬 Sorgu:</span>
                    <span className="flex-1 text-sm font-semibold text-white truncate">
                      &ldquo;{lastQuery}&rdquo;
                    </span>
                    <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 font-mono text-xs font-medium text-white">
                      {activeDatabase.filename}
                    </span>
                    <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium text-white">
                      {result.summary}
                    </span>
                  </div>
                  <ResultDashboard
                    result={result}
                    databaseFilename={activeDatabase.filename}
                  />
                </div>
              ) : (
                <WelcomeHero />
              )}
            </section>

          </div>
        </main>
      </div>

      {/* Footer */}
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
