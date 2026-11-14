// components/Header.tsx
"use client";

import React, { useState } from "react";
import { Zap, BarChart3, LogOut, Upload, Building2, ChevronDown, User } from "lucide-react";
import DatabaseSelector from "./DatabaseSelector";
import DatabaseUploadModal from "./DatabaseUploadModal";
import { DatabaseSource, apiDbToSource } from "@/lib/databases";
import { useAuth } from "@/lib/authContext";
import { ApiDatabase } from "@/lib/api";
import clsx from "clsx";

interface HeaderProps {
  databases: DatabaseSource[];
  activeDatabaseId: string;
  onDatabaseChange: (id: string) => void;
}

// ── Kullanıcı menüsü (gerçek auth) ───────────────────────────────
function UserMenu({ onUpload }: { onUpload: () => void }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  // Şirket baş harflerinden avatar üret (maks. 2 harf)
  const initials = user.company
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left shadow-lg transition",
          "border-slate-800/80 bg-[#0F172A]/80 backdrop-blur-md",
          "hover:border-blue-500/40 hover:bg-[#0F172A]",
          open && "border-blue-500/50 bg-[#0F172A] ring-2 ring-blue-500/20"
        )}
      >
        {/* Avatar */}
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/20 border border-blue-500/30 text-xs font-bold text-blue-300">
          {initials || <User className="h-4 w-4" />}
        </span>

        {/* İsim */}
        <span className="hidden sm:block min-w-0">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
            {user.email}
          </span>
          <span className="block truncate text-sm font-semibold text-white max-w-[140px]">
            {user.company}
          </span>
        </span>

        <ChevronDown
          className={clsx(
            "ml-1 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            open && "rotate-180 text-blue-400"
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] shadow-2xl shadow-black/80 animate-fade-in">
            {/* Kullanıcı bilgisi */}
            <div className="border-b border-slate-800/80 bg-[#0B1120]/60 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/30 text-sm font-bold text-blue-300">
                  {initials || <Building2 className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{user.company}</p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                </div>
              </div>
            </div>

            {/* Eylemler */}
            <div className="p-1.5">
              <button
                onClick={() => { setOpen(false); onUpload(); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-200 transition hover:bg-slate-800/80 hover:text-white"
              >
                <Upload className="h-4 w-4 text-blue-400" />
                Veritabanı Yükle (.db)
              </button>

              <button
                onClick={async () => { setOpen(false); await logout(); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-300 transition hover:bg-rose-950/40 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4 text-rose-400" />
                Çıkış Yap
              </button>
            </div>

            <div className="border-t border-slate-800/80 px-4 py-2">
              <p className="text-[10px] text-slate-500">
                🔒 Verileriniz yalnızca size aittir.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Ana bileşen ───────────────────────────────────────────────────
export default function Header({
  databases,
  activeDatabaseId,
  onDatabaseChange,
}: HeaderProps) {
  const { addDatabase } = useAuth();
  const [uploadOpen, setUploadOpen] = useState(false);

  const handleUploaded = (db: ApiDatabase) => {
    // Context'e ekle → DB listesi otomatik güncellenir
    addDatabase(db);
    // Yeni yüklenen DB'yi hemen aktif et
    onDatabaseChange(db.id);
  };

  return (
    <>
      <header className="relative border-b border-slate-800/80 bg-[#0B1120]/90 backdrop-blur-md shadow-2xl">
        {/* Dekoratif bloblar */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/15 blur-3xl" />
          <div className="absolute -bottom-16 left-1/3 h-48 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Logo + Başlık */}
            <div className="flex items-center gap-4">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 border border-blue-400/30 shadow-lg shadow-blue-600/25">
                <BarChart3 className="h-6 w-6 text-white" />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-white shadow">
                  AI
                </span>
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight text-white sm:text-xl">
                  KOBİ İş Zekası&nbsp;
                  <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent">
                    & Karar Destek Paneli
                  </span>
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                  <Zap className="h-3 w-3 text-blue-400" />
                  MCP Destekli · Self-Healing Text-to-SQL · Gerçek Zamanlı Analitik
                </p>
              </div>
            </div>

            {/* Sağ: Kullanıcı menüsü + DB seçici */}
            <div className="flex items-center gap-2">
              <UserMenu onUpload={() => setUploadOpen(true)} />
              <div className="h-8 w-px bg-slate-800 hidden sm:block" />
              <DatabaseSelector
                databases={databases}
                activeId={activeDatabaseId}
                onChange={onDatabaseChange}
              />
            </div>
          </div>
        </div>
      </header>

      {/* DB Yükleme Modalı */}
      <DatabaseUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />
    </>
  );
}
