// components/QuickSuggestions.tsx
"use client";

import React from "react";
import clsx from "clsx";
import { QUICK_SUGGESTIONS } from "@/lib/mockData";
import type { ApiQuickSuggestion } from "@/lib/api";

const colorMap = {
  blue:    { pill: "bg-blue-50 text-blue-600",    ring: "hover:ring-blue-300",    badge: "bg-blue-100 text-blue-700"   },
  amber:   { pill: "bg-amber-50 text-amber-600",  ring: "hover:ring-amber-300",   badge: "bg-amber-100 text-amber-700" },
  emerald: { pill: "bg-emerald-50 text-emerald-600", ring: "hover:ring-emerald-300", badge: "bg-emerald-100 text-emerald-700" },
  violet:  { pill: "bg-violet-50 text-violet-600", ring: "hover:ring-violet-300",  badge: "bg-violet-100 text-violet-700" },
  rose:    { pill: "bg-rose-50 text-rose-600",    ring: "hover:ring-rose-300",    badge: "bg-rose-100 text-rose-700"   },
} as const;

interface QuickSuggestionsProps {
  onSelect: (id: string, label: string) => void;
  suggestions?: ApiQuickSuggestion[];
  activeId?: string | null;
  disabled?: boolean;
}

export default function QuickSuggestions({
  onSelect,
  suggestions,
  activeId,
  disabled,
}: QuickSuggestionsProps) {
  const items = suggestions && suggestions.length > 0 ? suggestions : QUICK_SUGGESTIONS;

  return (
    <div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        ⚡ Hızlı Sorgular
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((s) => {
          const c = colorMap[s.color as keyof typeof colorMap] ?? colorMap.blue;
          const isActive = activeId === s.id;

          return (
            <button
              key={s.id}
              onClick={() => onSelect(s.id, s.label)}
              disabled={disabled}
              className={clsx(
                "group relative flex flex-col items-start gap-2 rounded-xl border-2 bg-white p-4 text-left transition-all duration-150",
                "shadow-card hover:shadow-card-hover",
                isActive
                  ? "border-blue-500 ring-4 ring-blue-100"
                  : `border-slate-100 ring-2 ring-transparent ${c.ring}`,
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
                <span className="text-sm font-semibold leading-snug text-slate-800 group-hover:text-slate-900">
                  {s.label}
                </span>
              </div>

              {/* Description */}
              <p className="text-xs leading-relaxed text-slate-500">{s.description}</p>

              {/* Active indicator */}
              {isActive && (
                <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
