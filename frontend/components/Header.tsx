// components/Header.tsx
"use client";

import React, { useState, useEffect } from "react";
import { Zap, LogOut, Building2, ChevronDown, User, AlertTriangle, X, Plus } from "lucide-react";
import DatabaseSelector from "./DatabaseSelector";
import DatabaseUploadModal from "./DatabaseUploadModal";
import { DatabaseSource } from "@/lib/databases";
import { useAuth } from "@/lib/authContext";
import { ApiDatabase, apiDeleteDb } from "@/lib/api";
import { deleteDbBackup } from "@/lib/dbBackupStore";
import clsx from "clsx";

interface HeaderProps {
  databases: DatabaseSource[];
  activeDatabaseId: string | null;
  onDatabaseChange: (id: string | null) => void;
  onDatabaseDeleted?: (db: DatabaseSource) => void;
  onResetToHome?: () => void;
  uploadOpen?: boolean;
  onUploadOpenChange?: (open: boolean) => void;
}

// ── Kullanıcı menüsü (gerçek auth) ───────────────────────────────
function UserMenu() {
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
          "border-white/20 bg-white/10 backdrop-blur-md",
          "hover:border-indigo-400/40 hover:bg-white/15",
          open && "border-indigo-400/50 bg-white/15 ring-2 ring-indigo-400/30"
        )}
      >
        {/* Avatar */}
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/30 text-xs font-bold text-white">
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
            open && "rotate-180 text-indigo-300"
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in">
            {/* Kullanıcı bilgisi */}
            <div className="border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-sm font-bold text-indigo-700">
                  {initials || <Building2 className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{user.company}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
              </div>
            </div>

            {/* Eylemler */}
            <div className="p-1.5">
              <button
                onClick={async () => { setOpen(false); await logout(); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-red-50 hover:text-red-600"
              >
                <LogOut className="h-4 w-4 text-red-400" />
                Çıkış Yap
              </button>
            </div>

            <div className="border-t border-slate-100 px-4 py-2">
              <p className="text-[10px] text-slate-400">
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
  onDatabaseDeleted,
  onResetToHome,
  uploadOpen: controlledUploadOpen,
  onUploadOpenChange,
}: HeaderProps) {
  const { user, addDatabase, removeDatabase } = useAuth();
  const [internalUploadOpen, setInternalUploadOpen] = useState(false);
  const [deletingDbId, setDeletingDbId] = useState<string | null>(null);
  const [domainToast, setDomainToast] = useState<string | null>(null);

  useEffect(() => {
    if (!domainToast) return;
    const timer = setTimeout(() => setDomainToast(null), 14000);
    return () => clearTimeout(timer);
  }, [domainToast]);

  const uploadOpen = controlledUploadOpen ?? internalUploadOpen;
  const setUploadOpen = (open: boolean) => {
    setInternalUploadOpen(open);
    onUploadOpenChange?.(open);
  };

  const handleUploaded = (db: ApiDatabase) => {
    // Context'e ekle → DB listesi otomatik güncellenir
    addDatabase(db);
    // Yeni yüklenen DB'yi hemen aktif et
    onDatabaseChange(db.id);
    if (db.is_sme_domain === false) {
      setDomainToast(
        db.domain_warning ||
          "Uyarı: Yüklediğiniz veri seti KOBİ / ticari işletme süreçleriyle ilgili görünmüyor. Daha sağlıklı iş zekası analizleri için satış, müşteri, ürün veya stok verileri içeren KOBİ odaklı bir veri seti yüklemeniz önerilir."
      );
    } else {
      setDomainToast(null);
    }
  };

  const handleDeleteDb = async (db: DatabaseSource) => {
    const confirmed = window.confirm(
      "Bu veritabanı ve ona ait tüm sorgu geçmişi kalıcı olarak silinecektir. Onaylıyor musunuz?"
    );
    if (!confirmed) return;

    setDeletingDbId(db.id);
    try {
      await apiDeleteDb(db.filename, db.id);

      if (user?.id) {
        await deleteDbBackup(user.id, db.id, db.filename);
      }

      removeDatabase(db.id);
      onDatabaseDeleted?.(db);

      if (db.id === activeDatabaseId) {
        const nextDb = databases.find((d) => d.id !== db.id) ?? null;
        onDatabaseChange(nextDb?.id ?? null);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Veritabanı silinirken bir hata oluştu.";
      window.alert(msg);
    } finally {
      setDeletingDbId(null);
    }
  };

  return (
    <>
      <header className="relative border-b border-white/15 bg-[#284B77] text-white">
        <div className="relative mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Logo + Başlık (tıklanınca temiz ana ekrana döner) */}
            <button
              type="button"
              onClick={onResetToHome}
              title="Ana ekrana dön"
              className="flex items-center gap-4 text-left transition opacity-95 hover:opacity-100 focus:outline-none cursor-pointer"
            >
              <img
                src="/icon.svg"
                alt="KOBİ İş Zekası"
                className="h-11 w-11 shrink-0 rounded-lg shadow-sm"
              />
              <div>
                <h1 className="text-lg font-semibold leading-tight text-white sm:text-xl">
                  KOBİ İş Zekası&nbsp;
                  <span style={{ color: "var(--color-accent-2)" }}>
                    & Karar Destek Paneli
                  </span>
                </h1>
                <p
                  className="mt-0.5 flex items-center gap-1.5 text-xs"
                  style={{ color: "var(--color-graphite-muted)" }}
                >
                  <Zap className="h-3 w-3" style={{ color: "var(--color-accent-2)" }} />
                  MCP Destekli · Self-Healing Text-to-SQL · Gerçek Zamanlı Analitik
                </p>
              </div>
            </button>

            {/* Sağ: + Yeni Sorgu + Kullanıcı menüsü + DB seçici */}
            <div className="flex flex-wrap items-center gap-2">
              {onResetToHome && activeDatabaseId && (
                <button
                  type="button"
                  onClick={onResetToHome}
                  title="Temiz yeni sorgu ekranına dön"
                  className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white shadow-sm backdrop-blur-md transition hover:border-indigo-300/60 hover:bg-white/25 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Yeni Sorgu</span>
                </button>
              )}
              <UserMenu />
              <div className="h-8 w-px bg-white/10 hidden sm:block" />
              <DatabaseSelector
                databases={databases}
                activeId={activeDatabaseId}
                onChange={onDatabaseChange}
                onUpload={() => setUploadOpen(true)}
                onDelete={handleDeleteDb}
                deletingId={deletingDbId}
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

      {/* KOBİ Domain Uygunluk Uyarı Toast'ı */}
      {domainToast && (
        <div
          role="alert"
          className="fixed right-4 top-20 z-50 w-full max-w-md animate-fade-in rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p className="flex-1 leading-relaxed font-medium">{domainToast}</p>
            <button
              type="button"
              onClick={() => setDomainToast(null)}
              aria-label="Uyarıyı kapat"
              className="rounded-lg p-1 text-amber-600 transition hover:bg-amber-100 hover:text-amber-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
