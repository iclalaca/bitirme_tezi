"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Database } from "lucide-react";
import clsx from "clsx";
import { DatabaseSource } from "@/lib/databases";

interface DatabaseSelectorProps {
  databases: DatabaseSource[];
  activeId: string;
  onChange: (id: string) => void;
}

export default function DatabaseSelector({
  databases,
  activeId,
  onChange,
}: DatabaseSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const active = databases.find((db) => db.id === activeId) ?? databases[0];

  useEffect(() => {
    if (!open) return;

    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selectDb = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={clsx(
          "group flex max-w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left shadow-lg transition",
          "border-slate-800/80 bg-[#0F172A]/80 backdrop-blur-md",
          "hover:border-blue-500/40 hover:bg-[#0F172A]",
          open && "border-blue-500/50 bg-[#0F172A] ring-2 ring-blue-500/20"
        )}
      >
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/20">
          <Database className="h-4 w-4 text-emerald-400" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0F172A]" />
        </span>

        <span className="min-w-0">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
            Aktif DB
          </span>
          <span className="block truncate font-mono text-sm font-semibold text-white">
            {active?.filename ?? "Veritabanı Seçilmedi"}
          </span>
        </span>

        <ChevronDown
          className={clsx(
            "ml-1 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            open && "rotate-180 text-blue-400"
          )}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Veritabanı seçimi"
          className="absolute right-0 z-50 mt-2 w-80 origin-top-right overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A] shadow-2xl shadow-black/80 animate-fade-in"
        >
          <div className="border-b border-slate-800/80 bg-[#0B1120]/60 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Kayıtlı veritabanları
            </p>
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5">
            {databases.map((db) => {
              const selected = db.id === active.id;
              return (
                <li key={db.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => selectDb(db.id)}
                    className={clsx(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition",
                      selected
                        ? "bg-blue-950/60 ring-1 ring-blue-500/40"
                        : "hover:bg-slate-800/60"
                    )}
                  >
                    <span
                      className={clsx(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        selected
                          ? "bg-blue-600 text-white"
                          : "bg-slate-800 text-slate-400"
                      )}
                    >
                      <Database className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-mono text-sm font-semibold text-white">
                          {db.filename}
                        </span>
                        {selected && (
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-400">
                            Aktif
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-400">
                        {db.label} · {db.description}
                      </span>
                      <span className="mt-1 block truncate text-[10px] text-slate-500">
                        {db.tables.join(" · ")}
                      </span>
                    </span>
                    {selected && (
                      <Check className="mt-1 h-4 w-4 shrink-0 text-blue-400" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
