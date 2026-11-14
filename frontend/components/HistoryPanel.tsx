// components/HistoryPanel.tsx
"use client";

import React from "react";
import {
  History,
  Clock,
  Search,
  Trash2,
  ChevronRight,
  X,
  Database,
  UserCircle2,
} from "lucide-react";
import { MockResponse } from "@/lib/mockData";
import { getDatabaseById, DatabaseSource } from "@/lib/databases";

/* ── Types ─────────────────────────────────────────────────────────── */
export interface HistoryEntry {
  id: string;
  query: string;
  mockId: string;
  databaseId: string;
  databaseName?: string;
  result: MockResponse;
  timestamp: Date | string;
}

interface HistoryPanelProps {
  entries: HistoryEntry[];
  activeEntryId: string | null;
  isOpen: boolean;
  onSelect: (entry: HistoryEntry) => void;
  onClear: () => void;
  onClose: () => void;
  /** Aktif kullanıcının adı — başlıkta gösterilir */
  userName: string;
  userAvatar: string;
  /** Kullanıcıya ait DB listesi — geçmişte DB adını göstermek için */
  userDatabases?: DatabaseSource[];
}

/* ── Helpers ───────────────────────────────────────────────────────── */
function timeAgo(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (!d || isNaN(d.getTime())) return "Az önce";
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffSec < 60) return "Az önce";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} saat önce`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} gün önce`;
}

/** Map mockId to a subtle accent colour class */
function accentDot(mockId: string): string {
  const map: Record<string, string> = {
    "top-products": "bg-emerald-400",
    "low-stock": "bg-amber-400",
    "monthly-revenue": "bg-blue-400",
    "regional-sales": "bg-purple-400",
    "cancelled-orders": "bg-rose-400",
  };
  return map[mockId] ?? "bg-slate-400";
}

/* ── Component ─────────────────────────────────────────────────────── */
export default function HistoryPanel({
  entries,
  activeEntryId,
  isOpen,
  onSelect,
  onClear,
  onClose,
  userName,
  userAvatar,
  userDatabases = [],
}: HistoryPanelProps) {
  return (
    <>
      {/* ── Mobile backdrop ───────────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* ── Sidebar ───────────────────────────────────────────────── */}
      <aside
        className={`
          history-panel
          fixed inset-y-0 left-0 z-40 flex w-80 flex-col border-r border-slate-800 bg-[#0B1120] text-slate-200
          shadow-xl transition-transform duration-300 ease-in-out
          lg:relative lg:z-0 lg:shadow-none lg:translate-x-0
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4 bg-[#0B1120]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 border border-blue-400/30 text-white shadow-sm">
              <History className="h-4 w-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Sorgu Geçmişi
              </h2>
              {/* Aktif kullanıcıya özel geçmiş etiketi */}
              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                <UserCircle2 className="h-3 w-3" />
                <span className="font-medium text-blue-400">{userAvatar} {userName}</span>
                &nbsp;·&nbsp;{entries.length} kayıt
              </span>
            </div>
          </div>

          {/* Close (mobile) */}
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 lg:hidden"
            aria-label="Paneli kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Entry list ─────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {entries.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-[#0F172A]">
                <Search className="h-6 w-6 text-slate-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-300">
                  Henüz sorgu yok
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Bir soru sorduğunuzda burada görünecek.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {entries.map((entry) => {
                const isActive = activeEntryId === entry.id;
                return (
                  <li key={entry.id}>
                    <button
                      onClick={() => onSelect(entry)}
                      className={`
                        group flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left
                        transition-all duration-150 border
                        ${
                          isActive
                            ? "bg-blue-950/60 ring-1 ring-blue-500/40 border-blue-500/30"
                            : "border-transparent hover:border-slate-800 hover:bg-[#0F172A]"
                        }
                      `}
                    >
                      {/* Accent dot */}
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${accentDot(
                          entry.mockId
                        )}`}
                      />

                      {/* Text content */}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            isActive ? "text-blue-300" : "text-slate-200 group-hover:text-white"
                          }`}
                        >
                          {entry.query}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <Clock className="h-3 w-3 text-slate-500" />
                          <span className="text-[11px] text-slate-400">
                            {timeAgo(entry.timestamp)}
                          </span>
                          <span className="text-[11px] text-slate-600">·</span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Database className="h-3 w-3" />
                            {entry.databaseName || getDatabaseById(entry.databaseId, userDatabases).filename}
                          </span>
                        </div>
                      </div>

                      {/* Chevron */}
                      <ChevronRight
                        className={`mt-1 h-4 w-4 shrink-0 transition ${
                          isActive
                            ? "text-blue-400"
                            : "text-slate-600 group-hover:text-slate-400"
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ── Footer: clear all ──────────────────────────────────── */}
        {entries.length > 0 && (
          <div className="border-t border-slate-800 px-4 py-3 bg-[#0B1120]">
            <button
              onClick={onClear}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-slate-400 transition hover:bg-rose-950/40 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Geçmişi Temizle
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
