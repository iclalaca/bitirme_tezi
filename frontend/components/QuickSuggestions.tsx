// components/QuickSuggestions.tsx
"use client";

import React from "react";
import clsx from "clsx";
import { QUICK_SUGGESTIONS } from "@/lib/mockData";

const colorMap = {
  blue:    { pill: "bg-blue-950/60 text-blue-400",    ring: "hover:border-blue-500/50",    badge: "bg-blue-900/40 text-blue-300 border border-blue-500/30" },
  amber:   { pill: "bg-amber-950/60 text-amber-400",  ring: "hover:border-amber-500/50",   badge: "bg-amber-900/40 text-amber-300 border border-amber-500/30" },
  emerald: { pill: "bg-emerald-950/60 text-emerald-400", ring: "hover:border-emerald-500/50", badge: "bg-emerald-900/40 text-emerald-300 border border-emerald-500/30" },
  violet:  { pill: "bg-violet-950/60 text-violet-400", ring: "hover:border-violet-500/50",  badge: "bg-violet-900/40 text-violet-300 border border-violet-500/30" },
  rose:    { pill: "bg-rose-950/60 text-rose-400",    ring: "hover:border-rose-500/50",    badge: "bg-rose-900/40 text-rose-300 border border-rose-500/30" },
} as const;

interface QuickSuggestionsProps {
  onSelect: (id: string, label: string) => void;
  activeId?: string | null;
  disabled?: boolean;
}

export default function QuickSuggestions({
  onSelect,
  activeId,
  disabled,
}: QuickSuggestionsProps) {
  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        ⚡ Hızlı Sorgular
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {QUICK_SUGGESTIONS.map((s) => {
          const c = colorMap[s.color];
          const isActive = activeId === s.id;

          return (
            <button
              key={s.id}
              onClick={() => onSelect(s.id, s.label)}
              disabled={disabled}
              className={clsx(
                "group relative flex flex-col items-start gap-2 rounded-xl border bg-[#0F172A] p-4 text-left transition-all duration-150",
                "shadow-card hover:shadow-card-hover hover:bg-[#111827]",
                isActive
                  ? "border-blue-500 ring-2 ring-blue-500/30 bg-blue-950/30"
                  : `border-slate-800 ${c.ring}`,
                disabled && "cursor-not-allowed opacity-60"
              )}
            >
              {/* Category badge */}
              <span className={clsx("rounded-md px-2 py-0.5 text-[10px] font-semibold", c.badge)}>
                {s.category}
              </span>

              {/* Icon + Label */}
              <div className="flex items-start gap-2.5">
                <span className="text-2xl leading-none">{s.icon}</span>
                <span className="text-sm font-semibold leading-snug text-slate-100 group-hover:text-white">
                  {s.label}
                </span>
              </div>

              {/* Description */}
              <p className="text-xs leading-relaxed text-slate-400">{s.description}</p>

              {/* Active indicator */}
              {isActive && (
                <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-blue-400 shadow-[0_0_8px_#38a5f6] animate-pulse" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
