// components/AuthPage.tsx
// Cobalt temalı açık zeminli Giriş / Kayıt ekranı — canlı ASCII dalga alanı
"use client";

import React, { useState, useEffect, useRef } from "react";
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
  ShieldCheck,
  RefreshCw,
  LineChart,
  Database,
} from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/lib/authContext";

type Mode = "login" | "register";

const FEATURES = [
  { Icon: ShieldCheck, text: "Salt-Okunur SQL Güvenliği" },
  { Icon: RefreshCw, text: "Self-Healing Text-to-SQL" },
  { Icon: LineChart, text: "Otomatik Analitik Grafikler" },
  { Icon: Database, text: "KOBİ'ye Özel DB İzolasyonu" },
];

// ── Cobalt 8x16 ASCII Karakter Dalgası + Teknik Akış Çizgileri ─────
const RAMP = " .:-=+*#%@";

function AsciiCobaltField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cellW = 10;
    const cellH = 18;
    const glyphColors = [
      "rgba(205, 217, 238, 0.55)", // --color-glyph-1
      "rgba(176, 196, 232, 0.65)", // --color-glyph-2
      "rgba(130, 162, 224, 0.72)", // --color-glyph-3
      "rgba(88, 130, 214, 0.78)",  // --color-glyph-4
      "rgba(52, 84, 184, 0.72)",   // --color-accent-deep
    ];

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let rafId = 0;
    let lastFrame = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / cellW);
      rows = Math.ceil(height / cellH);
    };

    const drawFrame = (tSec: number) => {
      ctx.clearRect(0, 0, width, height);

      // İnce teknik veri akış çizgileri (arka plan ızgara + akış hatları)
      ctx.strokeStyle = "rgba(180, 194, 218, 0.22)";
      ctx.lineWidth = 1;
      for (let r = 4; r < rows; r += 8) {
        const y = r * cellH + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      for (let c = 8; c < cols; c += 16) {
        const x = c * cellW + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = "top";

      const ptr = pointerRef.current;

      for (let r = 0; r < rows; r++) {
        const py = r * cellH;
        for (let c = 0; c < cols; c++) {
          const px = c * cellW;

          // Çok katmanlı dalga fonksiyonu
          const w1 = Math.sin(c * 0.085 - tSec * 1.15 + Math.cos(r * 0.14) * 1.6);
          const w2 = Math.cos(r * 0.11 + tSec * 0.75 + c * 0.04);
          const w3 = Math.sin((c + r) * 0.055 - tSec * 0.6);
          let intensity = (w1 * 0.45 + w2 * 0.35 + w3 * 0.2 + 1) * 0.5;

          // Soldan sağa hafif çözünme (ham veri -> yapılandırılmış sorgu hissi)
          const flowBias = 0.78 + 0.22 * Math.sin((c / Math.max(cols, 1)) * Math.PI);
          intensity *= flowBias;

          // İmleç merceği (pointer lens)
          if (ptr.active) {
            const dx = px - ptr.x;
            const dy = py - ptr.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 26000) {
              const boost = (1 - distSq / 26000) * 0.42;
              intensity = Math.min(1, intensity + boost);
            }
          }

          if (intensity < 0.34) continue;

          const norm = Math.min(0.999, Math.max(0, (intensity - 0.34) / 0.66));
          const charIdx = Math.floor(norm * (RAMP.length - 1)) + 1;
          const colorIdx = Math.min(
            glyphColors.length - 1,
            Math.floor(norm * glyphColors.length)
          );

          ctx.fillStyle = glyphColors[colorIdx];
          ctx.fillText(RAMP[charIdx] || "-", px, py);
        }
      }
    };

    const tick = (now: number) => {
      if (!document.hidden && now - lastFrame >= 33) {
        lastFrame = now;
        drawFrame(now * 0.001);
      }
      rafId = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);

    if (reducedMotion) {
      drawFrame(1.4);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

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
    <div className="relative min-h-screen overflow-x-clip bg-[var(--color-paper)] text-[var(--color-ink)]">
      {/* Canlı Cobalt ASCII Karakter Dalgası */}
      <AsciiCobaltField />

      {/* Ön plan içeriği */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-6 py-8 sm:px-10">
        {/* Üst ince marka şeridi */}
        <header className="flex items-center justify-between border-b border-[var(--color-rule)] pb-4">
          <div className="flex items-center gap-3">
            <div
              className="relative flex h-9 w-9 items-center justify-center rounded-md border"
              style={{
                backgroundColor: "var(--color-accent)",
                borderColor: "var(--color-accent-edge)",
              }}
            >
              <BarChart3 className="h-4 w-4 text-white" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-semibold tracking-tight text-[var(--color-ink)]">
                KOBİ İş Zekası
              </span>
              <span className="hidden text-xs text-[var(--color-muted)] sm:inline">
                MCP Destekli · Self-Healing Text-to-SQL
              </span>
            </div>
          </div>

          <div className="hidden items-center gap-1.5 text-xs font-medium text-[var(--color-muted)] sm:flex">
            <Zap className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Gerçek Zamanlı Analitik</span>
          </div>
        </header>

        {/* Orta 2 sütunlu ferah hero + form */}
        <main className="my-auto grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12 lg:gap-12">
          {/* Sol: Familjen Grotesk Başlık & Özellikler */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl bg-[var(--color-paper)]/85 p-1 backdrop-blur-[2px]">
              <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-[var(--color-ink)] sm:text-5xl">
                İşletmenizin verilerini{" "}
                <span style={{ color: "var(--color-accent)" }}>
                  doğal dilde
                </span>{" "}
                sorgulayın.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--color-ink-2)]">
                SQL bilgisine gerek duymadan Türkçe sorularla anlık analitik
                raporlar, yönetici özetleri ve karar destek grafikleri elde edin.
              </p>
            </div>

            {/* İnce çizgili teknik özellik listesi */}
            <div className="grid max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {FEATURES.map(({ Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--color-rule)] bg-white/90 px-3.5 py-2.5 shadow-sm backdrop-blur-sm"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                  <span className="text-sm font-medium text-[var(--color-ink-2)]">
                    {text}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Sağ: Temiz .card Giriş / Kayıt Kartı */}
          <div className="lg:col-span-5">
            <div className="card mx-auto w-full max-w-md bg-white/95 p-6 shadow-lg backdrop-blur-sm sm:p-8">
              {/* Tab switcher — Cobalt sunken tray */}
              <div className="mb-6 flex gap-1 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-3)] p-1">
                {(["login", "register"] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => switchMode(m)}
                    className={clsx(
                      "flex-1 rounded-md py-2 text-sm font-semibold transition-colors duration-150",
                      mode === m
                        ? "border border-[var(--color-rule-2)] bg-[var(--color-key-face)] text-[var(--color-ink)] shadow-sm"
                        : "text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    )}
                  >
                    {m === "login" ? "Giriş Yap" : "Kayıt Ol"}
                  </button>
                ))}
              </div>

              {/* Başlık */}
              <div className="mb-5">
                <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
                  {mode === "login" ? "Hesabınıza giriş yapın" : "Hesap oluşturun"}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {mode === "login"
                    ? "Şirket veritabanınıza erişmek için giriş yapın."
                    : "KOBİ'niz için ücretsiz hesap oluşturun."}
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--color-ink-2)]">
                      Şirket / KOBİ Adı
                    </label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Örn: Yılmaz Elektronik A.Ş."
                        className="w-full rounded-md border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)] placeholder-[var(--color-muted)] outline-none transition-colors focus:border-[var(--color-accent)] focus:bg-white focus:ring-2 focus:ring-[var(--color-accent-wash)]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-ink-2)]">
                    E-posta Adresi
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ornek@sirket.com"
                      autoComplete="email"
                      className="w-full rounded-md border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)] placeholder-[var(--color-muted)] outline-none transition-colors focus:border-[var(--color-accent)] focus:bg-white focus:ring-2 focus:ring-[var(--color-accent-wash)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--color-ink-2)]">
                    Şifre
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                    <input
                      type={showPw ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "register" ? "En az 6 karakter" : "Şifreniz"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      className="w-full rounded-md border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] py-2.5 pl-10 pr-10 text-sm text-[var(--color-ink)] placeholder-[var(--color-muted)] outline-none transition-colors focus:border-[var(--color-accent)] focus:bg-white focus:ring-2 focus:ring-[var(--color-accent-wash)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                      tabIndex={-1}
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={clsx(
                    "flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold",
                    isSubmitting
                      ? "cursor-not-allowed rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-[var(--color-muted)]"
                      : "cobalt-key-primary"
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

              <p className="mt-5 text-center text-sm text-[var(--color-muted)]">
                {mode === "login" ? (
                  <>
                    Hesabınız yok mu?{" "}
                    <button
                      onClick={() => switchMode("register")}
                      className="font-semibold text-[var(--color-accent)] hover:text-[var(--color-accent-deep)] hover:underline"
                    >
                      Kayıt olun
                    </button>
                  </>
                ) : (
                  <>
                    Zaten hesabınız var mı?{" "}
                    <button
                      onClick={() => switchMode("login")}
                      className="font-semibold text-[var(--color-accent)] hover:text-[var(--color-accent-deep)] hover:underline"
                    >
                      Giriş yapın
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </main>

        {/* Alt bilgi */}
        <footer className="border-t border-[var(--color-rule)] pt-4 text-center text-xs text-[var(--color-muted)]">
          YBS Lisans Bitirme Tezi · MCP Destekli Self-Healing Text-to-SQL İş Zekası Motoru
        </footer>
      </div>
    </div>
  );
}
