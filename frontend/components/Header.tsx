// components/Header.tsx
import React from "react";
import { Database, Zap, BarChart3 } from "lucide-react";

export default function Header() {
  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 shadow-2xl">
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-96 rounded-full bg-indigo-500/15 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <div className="flex items-center justify-between">
          {/* Left: Logo + Title */}
          <div className="flex items-center gap-4">
            {/* Logo mark */}
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-900/40">
              <BarChart3 className="h-6 w-6 text-white" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-bold text-white shadow">
                AI
              </span>
            </div>

            {/* Title block */}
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

          {/* Right: Status badges */}
          <div className="hidden items-center gap-2 sm:flex">
            <div className="glass flex items-center gap-1.5 rounded-lg px-3 py-1.5">
              <Database className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-xs font-medium text-slate-300">SQLite</span>
              <span className="ml-1 h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="glass flex items-center gap-1.5 rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-slate-300">Modül 1</span>
              <span className="ml-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                ✓ Hazır
              </span>
            </div>
            <div className="glass flex items-center gap-1.5 rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-slate-300">FastMCP</span>
              <span className="ml-1 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                ⏳ Yakında
              </span>
            </div>
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-4 flex gap-6 border-t border-white/10 pt-4">
          {[
            { label: "Toplam Kayıt",   value: "2.414",      sub: "5 tablo"       },
            { label: "Ciro (Mock)",    value: "₺13.5M",     sub: "İptal hariç"   },
            { label: "Test Sorusu",    value: "50",          sub: "Doğrulandı"    },
            { label: "Execution Acc.", value: "—",           sub: "Modül 2 sonrası" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col">
              <span className="text-sm font-semibold text-white">{s.value}</span>
              <span className="text-[11px] text-slate-400">
                {s.label} · {s.sub}
              </span>
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}
