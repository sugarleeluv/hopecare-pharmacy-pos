import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "HOPECARE APOTEK — Sistem Farmasi Terpadu Multi-Cabang",
  description:
    "Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya. E-Commerce Apotek Multi-Cabang, Hybrid Chatbot & Tanya Apoteker, POS Kasir, dan Akuntansi Perpetual Simpel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-[#FFFFFF] text-[#1E293B] min-h-screen flex flex-col selection:bg-[#00B4D8]/30 selection:text-[#0B2545]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
