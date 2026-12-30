import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { DevAgentation } from "@/components/layout/DevAgentation";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { InstallPwaPrompt } from "@/components/pwa/InstallPwaPrompt";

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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2563EB",
};

export const metadata: Metadata = {
  title: "HOPECARE APOTEK — Sistem Farmasi Terpadu Multi-Cabang",
  description:
    "Apotek multi-cabang di Semarang & Yogyakarta. Cek stok obat asli BPOM secara real-time, tebus resep dokter, dan konsultasi apoteker.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HopeCare",
  },
  icons: {
    icon: "/icon-192x192.webp",
    apple: "/icon-192x192.webp",
  },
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
        className="font-sans antialiased bg-[var(--surface-canvas)] text-[var(--text-primary)] min-h-[100dvh] overflow-x-hidden max-w-full flex flex-col selection:bg-[#3B82F6]/30 selection:text-[var(--text-primary)]"
      >
        <AppShell>{children}</AppShell>
        <PwaRegister />
        <InstallPwaPrompt />
        <DevAgentation />
      </body>
    </html>
  );
}
