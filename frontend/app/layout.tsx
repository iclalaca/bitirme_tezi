// app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/authContext";

export const metadata: Metadata = {
  title: "KOBİ İş Zekası & Karar Destek Paneli",
  description:
    "YBS Bitirme Tezi — MCP Destekli Self-Healing Text-to-SQL İş Zekası Motoru. Türkçe doğal dil sorularıyla anlık analitik veri ve karar destek grafikleri.",
  keywords: ["iş zekası", "text-to-sql", "KOBİ", "MCP", "yapay zeka", "karar destek"],
  applicationName: "KOBİ İş Zekası",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#090D16] text-slate-100 antialiased selection:bg-blue-600/30 selection:text-blue-200">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
