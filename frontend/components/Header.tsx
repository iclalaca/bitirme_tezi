// components/Header.tsx
import React from "react";
import { Zap, BarChart3 } from "lucide-react";
import DatabaseSelector from "./DatabaseSelector";
import UserSelector from "./UserSelector";
import { DatabaseSource } from "@/lib/databases";
import { MockUser } from "@/lib/users";

interface HeaderProps {
  databases: DatabaseSource[];
  activeDatabaseId: string;
  onDatabaseChange: (id: string) => void;
  activeUserId: string;
  onUserChange: (user: MockUser) => void;
}

export default function Header({
  databases,
  activeDatabaseId,
  onDatabaseChange,
  activeUserId,
  onUserChange,
}: HeaderProps) {
  return (
    <header className="relative bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 shadow-2xl">
      {/* Decorative blobs — clipped separately so the dropdowns can overflow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-16 left-1/3 h-48 w-96 rounded-full bg-indigo-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Logo + Title */}
          <div className="flex items-center gap-4">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-900/40">
              <BarChart3 className="h-6 w-6 text-white" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-bold text-white shadow">
                AI
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold leading-tight text-white sm:text-xl">
                  KOBİ İş Zekası&nbsp;
                  <span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">
                    & Karar Destek Paneli
                  </span>
                </h1>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                <Zap className="h-3 w-3 text-blue-400" />
                MCP Destekli · Self-Healing Text-to-SQL · Gerçek Zamanlı Analitik
              </p>
            </div>
          </div>

          {/* Right side: User selector + DB selector */}
          <div className="flex items-center gap-2">
            {/* Kullanıcı / Rol Seçici */}
            <UserSelector
              activeUserId={activeUserId}
              onChange={onUserChange}
            />

            {/* Ayırıcı çizgi */}
            <div className="h-8 w-px bg-white/10 hidden sm:block" />

            {/* Veritabanı seçici (sadece yetkili DB'ler gelir) */}
            <DatabaseSelector
              databases={databases}
              activeId={activeDatabaseId}
              onChange={onDatabaseChange}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
