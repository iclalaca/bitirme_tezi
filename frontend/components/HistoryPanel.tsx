// components/HistoryPanel.tsx
"use client";

import React, { useState, useEffect } from "react";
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
  onDelete: (entry: HistoryEntry) => void;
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
  onDelete,
  onClear,
  onClose,
  userName,
  userAvatar,
  userDatabases = [],
}: HistoryPanelProps) {
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    entry: HistoryEntry;
  } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  return (
    <>
      {/* ── Mobile backdrop ───────────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* ── Sidebar ───────────────────────────────────────────────── */}
      <aside
        className={`
          history-panel
          fixed inset-y-0 left-0 z-40 flex w-80 flex-col border-r border-slate-200/80 bg-white
          shadow-xl transition-transform duration-300 ease-in-out
          lg:relative lg:z-0 lg:shadow-none lg:translate-x-0
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-sm">
              <History className="h-4 w-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                Sorgu Geçmişi
              </h2>
              {/* Aktif kullanıcıya özel geçmiş etiketi */}
              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                <UserCircle2 className="h-3 w-3" />
                <span className="font-medium text-indigo-600">{userAvatar} {userName}</span>
                &nbsp;·&nbsp;{entries.length} kayıt
              </span>
            </div>
          </div>

          {/* Close (mobile) */}
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 lg:hidden"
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
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50">
                <Search className="h-6 w-6 text-slate-300" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Henüz sorgu yok
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Bir soru sorduğunuzda burada görünecek.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {entries.map((entry) => {
                const isActive = activeEntryId === entry.id;
                return (
                  <li
                    key={entry.id}
                    className="group relative"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextMenu({ x: e.clientX, y: e.clientY, entry });
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(entry)}
                      className={`
                        flex w-full items-start gap-3 rounded-xl px-3 py-3 pr-9 text-left
                        transition-all duration-150
                        ${
                          isActive
                            ? "bg-blue-50 ring-1 ring-blue-200"
                            : "hover:bg-slate-50"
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
                            isActive ? "text-blue-700" : "text-slate-700"
                          }`}
                        >
                          {entry.query}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <Clock className="h-3 w-3 text-slate-400" />
                          <span className="text-[11px] text-slate-400">
                            {timeAgo(entry.timestamp)}
                          </span>
                          <span className="text-[11px] text-slate-300">·</span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Database className="h-3 w-3" />
                            {entry.databaseName || getDatabaseById(entry.databaseId, userDatabases).filename}
                          </span>
                        </div>
                      </div>

                      {/* Chevron (hover'da silme ikonu belirir) */}
                      <ChevronRight
                        className={`mt-1 h-4 w-4 shrink-0 transition group-hover:opacity-0 ${
                          isActive
                            ? "text-blue-400"
                            : "text-slate-300"
                        }`}
                      />
                    </button>

                    {/* Hover'da sağ tarafta tekil silme ikonu */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(entry);
                      }}
                      title="Bu Sorguyu Sil"
                      aria-label="Bu Sorguyu Sil"
                      className="absolute right-2.5 top-3 rounded-lg p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ── Footer: clear all ──────────────────────────────────── */}
        {entries.length > 0 && (
          <div className="border-t border-slate-100 px-4 py-3">
            <button
              onClick={onClear}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Geçmişi Temizle
            </button>
          </div>
        )}
      </aside>

      {/* ── Sağ tık özel menüsü ───────────────────────────────────── */}
      {contextMenu && (
        <div
          style={{
            left: Math.min(contextMenu.x, typeof window !== "undefined" ? window.innerWidth - 190 : contextMenu.x),
            top: Math.min(contextMenu.y, typeof window !== "undefined" ? window.innerHeight - 60 : contextMenu.y),
          }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 min-w-[172px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-xl animate-fade-in"
          role="menu"
        >
          <button
            type="button"
            onClick={() => {
              onDelete(contextMenu.entry);
              setContextMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50"
            role="menuitem"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            Bu Sorguyu Sil
          </button>
        </div>
      )}
    </>
  );
}
