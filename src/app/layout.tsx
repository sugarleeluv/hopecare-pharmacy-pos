import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { DevAgentation } from "@/components/layout/DevAgentation";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HOPECARE APOTEK — Sistem Farmasi Terpadu Multi-Cabang",
  description:
    "Apotek multi-cabang di Semarang & Yogyakarta. Cek stok obat asli BPOM secara real-time, tebus resep dokter, dan konsultasi apoteker.",
};

const themeInitScript = `
(function() {
  try {
    var stored = window.localStorage.getItem('hopecare-theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (!stored && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${inter.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[var(--surface-canvas)] text-[var(--text-primary)] min-h-screen flex flex-col selection:bg-[#3B82F6]/30 selection:text-[var(--text-primary)]"
      >
        <AppShell>{children}</AppShell>
        <DevAgentation />
      </body>
    </html>
  );
}
