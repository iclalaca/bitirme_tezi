// components/SearchBar.tsx
"use client";

import React, { useRef, useEffect } from "react";
import { Search, Loader2, Sparkles } from "lucide-react";
import clsx from "clsx";

interface SearchBarProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  activeDatabaseName: string;
}

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  isLoading,
  activeDatabaseName,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !isLoading) onSubmit();
  };

  return (
    <div className="w-full">
      <p className="mb-3 text-sm font-medium text-slate-500">
        <Sparkles className="mr-1 inline h-4 w-4 text-blue-500" />
        Yöneticinize doğal dilde Türkçe bir soru sorun
      </p>

      <div
        className={clsx(
          "flex items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 shadow-card transition-all duration-200",
          isLoading
            ? "border-blue-400 ring-4 ring-blue-100"
            : "border-slate-200 hover:border-slate-300 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100"
        )}
      >
        {/* Icon */}
        <div className="shrink-0">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
          ) : (
            <Search className="h-5 w-5 text-slate-400" />
          )}
        </div>

        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKey}
          disabled={isLoading}
          placeholder="Örn: Geçen ay en çok satan 3 ürün nedir?"
          className="min-w-0 flex-1 bg-transparent text-base text-slate-800 placeholder-slate-400 outline-none disabled:opacity-60"
        />

        {/* Clear */}
        {value && !isLoading && (
          <button
            onClick={() => onChange("")}
            className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Temizle"
          >
            <span className="text-lg leading-none">×</span>
          </button>
        )}

        {/* Submit button */}
        <button
          onClick={onSubmit}
          disabled={isLoading || !value.trim()}
          className={clsx(
            "shrink-0 flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-150",
            isLoading || !value.trim()
              ? "cursor-not-allowed bg-slate-100 text-slate-400"
              : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg hover:shadow-blue-500/30 active:scale-95"
          )}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>İşleniyor</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>Sorgula</span>
            </>
          )}
        </button>
      </div>

      {/* Helper text */}
      <p className="mt-2 text-xs text-slate-400">
        ↵ Enter ile sorgula · Sorgular{" "}
        <span className="font-mono font-medium text-slate-500">{activeDatabaseName}</span>
        {" "}üzerinde çalışır
      </p>
    </div>
  );
}
