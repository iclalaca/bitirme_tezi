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
  HardDrive,
} from "lucide-react";
import clsx from "clsx";
import { apiUploadDb, ApiDatabase } from "@/lib/api";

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
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setLabel("");
    setError(null);
    setSuccess(false);
  };

  const handleClose = () => {
    if (isUploading) return;
    reset();
    onClose();
  };

  const ALLOWED_EXTS = [".db", ".xlsx", ".xls", ".csv"];

  const validateFile = (f: File): string | null => {
    const lower = f.name.toLowerCase();
    if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext)))
      return "Yalnızca .db, .xlsx, .xls veya .csv dosyaları kabul edilir.";
    if (f.size > 60 * 1024 * 1024) return "Dosya boyutu 60 MB'ı aşamaz.";
    return null;
  };

  const stripExt = (name: string) =>
    ALLOWED_EXTS.reduce((n, ext) => n.replace(new RegExp(`\\${ext}$`, "i"), ""), name);

  const handleFile = (f: File) => {
    const err = validateFile(f);
    if (err) { setError(err); return; }
    setError(null);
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
    try {
      const db = await apiUploadDb(file, label || stripExt(file.name));
      setSuccess(true);
      onUploaded(db);
      setTimeout(() => { handleClose(); }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Yükleme hatası.");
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
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="animate-fade-in w-full max-w-md rounded-2xl border border-slate-800 bg-[#0F172A] text-slate-100 shadow-2xl shadow-black/80">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1120]/70 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 border border-blue-400/30 text-white">
                <HardDrive className="h-4 w-4 text-white" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Veritabanı Yükle</h2>
                <p className="text-[10px] text-slate-400">SQLite (.db), Excel (.xlsx/.xls) veya CSV — maks. 60 MB</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={isUploading}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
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
                  ? "border-blue-500 bg-blue-950/40"
                  : file
                  ? "border-emerald-500/50 bg-emerald-950/30"
                  : "border-slate-700 bg-[#0B1120] hover:border-blue-500/50 hover:bg-[#0B1120]/90"
              )}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".db,.xlsx,.xls,.csv"
                className="hidden"
                onChange={handleInputChange}
              />

              {success ? (
                <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              ) : file ? (
                <Database className="h-10 w-10 text-emerald-400" />
              ) : (
                <Upload className={clsx("h-10 w-10", isDragging ? "text-blue-400" : "text-slate-500")} />
              )}

              {success ? (
                <p className="text-sm font-semibold text-emerald-400">Yüklendi! ✓</p>
              ) : file ? (
                <div className="text-center">
                  <p className="text-sm font-semibold text-emerald-400">{file.name}</p>
                  <p className="text-xs text-slate-400">{formatSize(file.size)}</p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-200">
                    .db / .xlsx / .xls / .csv dosyasını sürükleyin veya seçin
                  </p>
                  <p className="text-xs text-slate-500">Maksimum 60 MB</p>
                </div>
              )}
            </div>

            {/* Label input */}
            {file && !success && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Veritabanı Etiketi (isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Örn: Satış 2024, Depo DB"
                  className="w-full rounded-xl border border-slate-700 bg-[#0B1120] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            )}

            {/* Hata */}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Actions */}
            {!success && (
              <div className="flex gap-3">
                <button
                  onClick={handleClose}
                  disabled={isUploading}
                  className="flex-1 rounded-xl border border-slate-700 bg-[#0B1120] py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
                >
                  İptal
                </button>
                <button
                  onClick={handleUpload}
                  disabled={!file || isUploading}
                  className={clsx(
                    "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all",
                    !file || isUploading
                      ? "cursor-not-allowed bg-slate-800 text-slate-500"
                      : "bg-blue-600 text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500 active:scale-95"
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
            )}
          </div>
        </div>
      </div>
    </>
  );
}
