// components/UserSelector.tsx
"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogIn, Shield } from "lucide-react";
import clsx from "clsx";
import { USERS, MockUser } from "@/lib/users";

interface UserSelectorProps {
  activeUserId: string;
  onChange: (user: MockUser) => void;
}

export default function UserSelector({ activeUserId, onChange }: UserSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const active = USERS.find((u) => u.id === activeUserId) ?? USERS[0];

  // Dış tıklama / ESC ile kapat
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

  return (
    <div ref={wrapRef} className="relative shrink-0">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={clsx(
          "group flex max-w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left shadow-lg transition",
          "border-white/10 bg-white/10 backdrop-blur-md",
          "hover:border-indigo-400/40 hover:bg-white/15",
          open && "border-indigo-400/50 bg-white/15 ring-2 ring-indigo-400/30"
        )}
      >
        {/* Avatar */}
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-400/15 text-lg leading-none select-none">
          {active.avatar}
        </span>

        {/* Name + Title */}
        <span className="min-w-0 hidden sm:block">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
            {active.department}
          </span>
          <span className="block truncate text-sm font-semibold text-white max-w-[140px]">
            {active.name}
          </span>
        </span>

        <ChevronDown
          className={clsx(
            "ml-1 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            open && "rotate-180 text-indigo-300"
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Kullanıcı seçimi"
          className="absolute right-0 z-50 mt-2 w-72 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-center gap-2 border-b border-slate-100 px-3.5 py-2.5">
            <LogIn className="h-3.5 w-3.5 text-indigo-500" />
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Kullanıcı / Rol Seçin
            </p>
          </div>

          <ul className="p-1.5">
            {USERS.map((user) => {
              const isSelected = user.id === active.id;
              return (
                <li key={user.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => { onChange(user); setOpen(false); }}
                    className={clsx(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition",
                      isSelected ? "bg-indigo-50 ring-1 ring-indigo-100" : "hover:bg-slate-50"
                    )}
                  >
                    {/* Avatar */}
                    <span
                      className={clsx(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl leading-none select-none",
                        isSelected ? "bg-indigo-600" : "bg-slate-100"
                      )}
                    >
                      {user.avatar}
                    </span>

                    {/* Info */}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-800">
                          {user.name}
                        </span>
                        {isSelected && (
                          <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-indigo-700">
                            Aktif
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {user.title}
                      </span>
                      {/* DB yetki özeti */}
                      <span className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                        <Shield className="h-3 w-3" />
                        {user.allowedDatabaseIds.length} veritabanı yetkisi
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Footer note */}
          <div className="border-t border-slate-100 px-3.5 py-2">
            <p className="text-[10px] text-slate-400">
              🔒 Her kullanıcı yalnızca yetkili veritabanlarını görebilir.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
