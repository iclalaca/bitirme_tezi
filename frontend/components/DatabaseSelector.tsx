"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Database, Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import { DatabaseSource } from "@/lib/databases";

interface DatabaseSelectorProps {
  databases: DatabaseSource[];
  activeId: string | null;
  onChange: (id: string) => void;
  onUpload?: () => void;
  onDelete?: (db: DatabaseSource) => void;
  deletingId?: string | null;
}

export default function DatabaseSelector({
  databases,
  activeId,
  onChange,
  onUpload,
  onDelete,
  deletingId,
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
          "border-white/20 bg-white/10 backdrop-blur-md",
          "hover:border-blue-400/40 hover:bg-white/15",
          open && "border-blue-400/50 bg-white/15 ring-2 ring-blue-400/30"
        )}
      >
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15">
          <Database className="h-4 w-4 text-emerald-300" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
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
            open && "rotate-180 text-blue-300"
          )}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Veritabanı seçimi"
          className="absolute right-0 z-50 mt-2 w-80 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in"
        >
          <div className="border-b border-slate-100 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Kayıtlı veritabanları
            </p>
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5">
            {databases.map((db) => {
              const selected = db.id === active?.id;
              return (
                <li key={db.id} className="group relative">
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => selectDb(db.id)}
                    className={clsx(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition",
                      onDelete && "pr-9",
                      selected
                        ? "bg-blue-50 ring-1 ring-blue-100"
                        : "hover:bg-slate-50"
                    )}
                  >
                    <span
                      className={clsx(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        selected
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      )}
                    >
                      <Database className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-mono text-sm font-semibold text-slate-800">
                          {db.filename}
                        </span>
                        {selected && (
                          <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                            Aktif
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {db.label} · {db.description}
                      </span>
                      <span className="mt-1 block truncate text-[10px] text-slate-400">
                        {db.tables.join(" · ")}
                      </span>
                    </span>
                    {selected && (
                      <Check
                        className={clsx(
                          "mt-1 h-4 w-4 shrink-0 text-blue-600 transition",
                          onDelete && "mr-1"
                        )}
                      />
                    )}
                  </button>

                  {onDelete && (
                    <button
                      type="button"
                      disabled={deletingId === db.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(db);
                      }}
                      title="Bu Veritabanını Sil"
                      aria-label={`${db.filename} veritabanını sil`}
                      className="absolute right-2.5 top-3 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {onUpload && (
            <div className="border-t border-slate-100 bg-slate-50/70 p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onUpload();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99]"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Yeni Veritabanı Yükle (.db / .sqlite / .sql / .csv / .xlsx)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
