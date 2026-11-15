// components/AuthPage.tsx
// Şık Giriş / Kayıt ekranı — backend çalışmadığında da kullanılabilir
"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Zap,
  Eye,
  EyeOff,
  Loader2,
  Building2,
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/lib/authContext";

type Mode = "login" | "register";

// ── Feature pills ─────────────────────────────────────────────────
const FEATURES = [
  { icon: "🔒", text: "Salt-Okunur SQL Güvenliği" },
  { icon: "🔄", text: "Self-Healing Text-to-SQL" },
  { icon: "📊", text: "Otomatik Analitik Grafikler" },
  { icon: "🏢", text: "KOBİ'ye Özel DB İzolasyonu" },
  { icon: "⚡", text: "MCP Protokol Desteği" },
];

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const reset = () => {
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();

    // Basit validasyon
    if (!email.trim() || !password.trim()) {
      setError("E-posta ve şifre alanları zorunludur.");
      return;
    }
    if (mode === "register" && !company.trim()) {
      setError("Şirket adı zorunludur.");
      return;
    }
    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalıdır.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password, company.trim());
        setSuccess("Hesabınız oluşturuldu! Yönlendiriliyorsunuz...");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Sunucu bağlantı hatası.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    reset();
    setEmail("");
    setPassword("");
    setCompany("");
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Sol: Marka paneli ──────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-12 relative overflow-hidden">
        {/* Dekoratif bloblar */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-64 w-80 rounded-full bg-indigo-500/15 blur-3xl" />
        </div>

        <div className="relative">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-900/40">
              <BarChart3 className="h-6 w-6 text-white" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-bold text-white shadow">
                AI
              </span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">KOBİ İş Zekası</h1>
              <p className="text-xs text-slate-400 flex items-center gap-1">
                <Zap className="h-3 w-3 text-blue-400" />
                MCP Destekli · Self-Healing Text-to-SQL
              </p>
            </div>
          </div>
        </div>

        {/* Orta içerik */}
        <div className="relative space-y-8">
          <div>
            <h2 className="text-3xl font-bold text-white leading-tight">
              İşletmenizin verilerini{" "}
              <span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">
                doğal dilde
              </span>{" "}
              sorgulayın
            </h2>
            <p className="mt-3 text-slate-400 text-sm leading-relaxed">
              SQL bilgisine gerek duymadan Türkçe sorularla anlık analitik
              raporlar ve karar destek grafikleri elde edin.
            </p>
          </div>

          {/* Feature list */}
          <ul className="space-y-3">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-base">
                  {f.icon}
                </span>
                <span className="text-sm text-slate-300">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="relative">
          <p className="text-xs text-slate-500">
            YBS Lisans Bitirme Tezi · MCP Destekli Self-Healing Text-to-SQL İş Zekası Motoru
          </p>
        </div>
      </div>

      {/* ── Sağ: Form paneli ───────────────────────────────────── */}
      <div className="flex flex-1 flex-col justify-center px-6 py-12 sm:px-12 bg-white">
        {/* Mobile logo */}
        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600">
            <BarChart3 className="h-5 w-5 text-white" />
          </div>
          <span className="text-base font-bold text-slate-800">KOBİ İş Zekası</span>
        </div>

        <div className="mx-auto w-full max-w-sm">
          {/* Tab switcher */}
          <div className="mb-8 flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(["login", "register"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                className={clsx(
                  "flex-1 rounded-lg py-2 text-sm font-semibold transition-all duration-150",
                  mode === m
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                )}
              >
                {m === "login" ? "Giriş Yap" : "Kayıt Ol"}
              </button>
            ))}
          </div>

          {/* Başlık */}
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">
              {mode === "login" ? "Hesabınıza giriş yapın" : "Hesap oluşturun"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "login"
                ? "Şirket veritabanınıza erişmek için giriş yapın."
                : "KOBİ'niz için ücretsiz hesap oluşturun."}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Şirket adı (sadece kayıt) */}
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Şirket / KOBİ Adı
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Örn: Yılmaz Elektronik A.Ş."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            )}

            {/* E-posta */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                E-posta Adresi
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@sirket.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* Şifre */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Şifre
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "En az 6 karakter" : "Şifreniz"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Hata mesajı */}
            {error && (
              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Başarı mesajı */}
            {success && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {success}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className={clsx(
                "flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-all",
                isSubmitting
                  ? "cursor-not-allowed bg-slate-200 text-slate-400"
                  : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25 hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg active:scale-95"
              )}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === "login" ? "Giriş yapılıyor..." : "Hesap oluşturuluyor..."}</span>
                </>
              ) : (
                <>
                  <span>{mode === "login" ? "Giriş Yap" : "Hesap Oluştur"}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Switch mode */}
          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === "login" ? (
              <>
                Hesabınız yok mu?{" "}
                <button
                  onClick={() => switchMode("register")}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Kayıt olun
                </button>
              </>
            ) : (
              <>
                Zaten hesabınız var mı?{" "}
                <button
                  onClick={() => switchMode("login")}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  Giriş yapın
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
