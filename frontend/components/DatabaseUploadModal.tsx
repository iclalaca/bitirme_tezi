// components/DatabaseUploadModal.tsx
// Kullanıcıya özel .db dosyası yükleme modalı
"use client";

import React, { useState, useRef, useCallback } from "react";
import {
  X,
  Upload,
  Database,
  Loader2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  HardDrive,
} from "lucide-react";
import clsx from "clsx";
import { apiUploadDb, apiDownloadDbBlob, ApiDatabase } from "@/lib/api";
import { useAuth } from "@/lib/authContext";
import { saveDbBackup, unmarkDbDeleted } from "@/lib/dbBackupStore";

interface DatabaseUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (db: ApiDatabase) => void;
}

export default function DatabaseUploadModal({
  isOpen,
  onClose,
  onUploaded,
}: DatabaseUploadModalProps) {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domainWarning, setDomainWarning] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const clearSelectedFile = () => {
    setFile(null);
    setLabel("");
    if (fileRef.current) {
      fileRef.current.value = "";
    }
  };

  const reset = () => {
    clearSelectedFile();
    setError(null);
    setDomainWarning(null);
    setSuccess(false);
  };

  const handleClose = () => {
    if (isUploading) return;
    reset();
    onClose();
  };

  const ALLOWED_EXTS = [".db", ".sqlite", ".sql", ".xlsx", ".xls", ".csv"];

  const validateFile = (f: File): string | null => {
    const lower = f.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext)))
      return "Yalnızca .db, .sqlite, .sql, .xlsx, .xls veya .csv dosyaları kabul edilir.";
    if (f.size > 60 * 1024 * 1024) return "Dosya boyutu 60 MB'ı aşamaz.";
    return null;
  };

  const stripExt = (name: string) =>
    ALLOWED_EXTS.reduce((n, ext) => n.replace(new RegExp(`\\${ext}$`, "i"), ""), name);

  const handleFile = (f: File) => {
    const err = validateFile(f);
    if (err) { setError(err); return; }
    setError(null);
    setDomainWarning(null);
    setFile(f);
    if (!label) setLabel(stripExt(f.name));
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setError(null);
    setDomainWarning(null);
    try {
      const db = await apiUploadDb(file, label || stripExt(file.name));
      if (db.is_sme_domain === false) {
        clearSelectedFile();
        setDomainWarning(
          db.domain_warning ||
            "Bu veri seti KOBİ / ticari işletme süreçleriyle ilgili görünmediği için sisteme yüklenmedi. Lütfen satış, müşteri, ürün veya stok verileri içeren KOBİ odaklı bir veri seti yükleyin."
        );
        return;
      }
      if (user?.id) {
        unmarkDbDeleted(user.id, db.filename);
        const isAlreadySqlite = /\.(db|sqlite)$/i.test(file.name);
        let backupBlob: Blob = file;
        let isSqlite = isAlreadySqlite;
        if (!isAlreadySqlite) {
          try {
            backupBlob = await apiDownloadDbBlob(db.id);
            isSqlite = true;
          } catch {
            // İndirme başarısız olursa orijinal dosyayı yedekle
            backupBlob = file;
            isSqlite = false;
          }
        }
        await saveDbBackup({
          userId: user.id,
          dbId: db.id,
          filename: db.filename,
          label: db.label,
          mimeType: isSqlite ? "application/x-sqlite3" : file.type || "application/octet-stream",
          blob: backupBlob,
          uploadedAt: db.uploaded_at,
          isSqlite,
        });
      }
      setSuccess(true);
      onUploaded(db);
      setTimeout(() => { handleClose(); }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Yükleme hatası.";
      if (/kobi̇|kobi|ticari işletme/i.test(msg)) {
        clearSelectedFile();
        setDomainWarning(msg);
      } else {
        setError(msg);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="animate-fade-in w-full max-w-md rounded-2xl bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
                <HardDrive className="h-4 w-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800">Veritabanı Yükle</h2>
                <p className="text-[10px] text-slate-400">SQLite (.db/.sqlite), SQL (.sql), Excel (.xlsx/.xls) veya CSV — maks. 60 MB</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={isUploading}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            {/* Drag & Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className={clsx(
                "relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 transition-all",
                isDragging
                  ? "border-blue-400 bg-blue-50"
                  : file
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/50"
              )}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".db,.sqlite,.sql,.xlsx,.xls,.csv"
                className="hidden"
                onChange={handleInputChange}
              />

              {success ? (
                <CheckCircle2 className="h-10 w-10 text-emerald-500" />
              ) : file ? (
                <Database className="h-10 w-10 text-emerald-500" />
              ) : (
                <Upload className={clsx("h-10 w-10", isDragging ? "text-blue-500" : "text-slate-300")} />
              )}

              {success ? (
                <p className="text-sm font-semibold text-emerald-700">Yüklendi! ✓</p>
              ) : file ? (
                <div className="text-center">
                  <p className="text-sm font-semibold text-emerald-700">{file.name}</p>
                  <p className="text-xs text-slate-500">{formatSize(file.size)}</p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-600">
                    .db / .sqlite / .sql / .xlsx / .xls / .csv dosyasını sürükleyin veya seçin
                  </p>
                  <p className="text-xs text-slate-400">Maksimum 60 MB</p>
                </div>
              )}
            </div>

            {/* Label input */}
            {file && !success && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Veritabanı Etiketi (isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Örn: Satış 2024, Depo DB"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}

            {/* Hata */}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* KOBİ Alanı Uygunluk Uyarısı */}
            {domainWarning && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span className="leading-relaxed">{domainWarning}</span>
                </div>
              </div>
            )}

            {/* Actions */}
            {!success && domainWarning ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 transition-all hover:from-blue-700 hover:to-indigo-700 active:scale-95"
                >
                  <Upload className="h-4 w-4" />
                  <span>Başka Bir DB Yükle</span>
                </button>
              </div>
            ) : !success ? (
              <div className="flex gap-3">
                <button
                  onClick={handleClose}
                  disabled={isUploading}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  İptal
                </button>
                <button
                  onClick={handleUpload}
                  disabled={!file || isUploading}
                  className={clsx(
                    "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all",
                    !file || isUploading
                      ? "cursor-not-allowed bg-slate-100 text-slate-400"
                      : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 active:scale-95"
                  )}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Yükleniyor...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>Yükle</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
