"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  PackageCheck,
} from "lucide-react";

export interface TermsPoint {
  title: string;
  description: string;
}

export interface TermsTabItem {
  id: string;
  label: string;
  description: string;
  iconName: "file-check" | "clipboard-check" | "credit-card" | "package-check";
  points: TermsPoint[];
}

export const TERMS_TABS: TermsTabItem[] = [
  {
    id: "layanan-akun",
    label: "Layanan & Akun",
    description: "Ketentuan dasar saat menggunakan platform HopeCare Apotek.",
    iconName: "file-check",
    points: [
      {
        title: "Data Akun Akurat",
        description:
          "Gunakan identitas dan kontak aktif agar pesanan serta resep dapat diproses tepat waktu.",
      },
      {
        title: "Akses Layanan Resmi",
        description:
          "Platform melayani katalog obat, tebus resep dokter, dan konsultasi apoteker.",
      },
      {
        title: "Kepatuhan Penggunaan",
        description:
          "Jaga kerahasiaan akun Anda dan gunakan layanan sesuai aturan yang berlaku.",
      },
    ],
  },
  {
    id: "validasi-resep",
    label: "Validasi Resep",
    description: "Aturan klinis dan verifikasi obat keras oleh Apoteker ber-SIPA.",
    iconName: "clipboard-check",
    points: [
      {
        title: "Resep Dokter Sah",
        description:
          "Obat keras wajib disertai foto resep dokter asli yang jelas dan masih berlaku.",
      },
      {
        title: "Telaah Apoteker ber-SIPA",
        description:
          "Seluruh resep diverifikasi secara manual demi memastikan keamanan dan ketepatan dosis.",
      },
      {
        title: "Hak Penolakan Resep",
        description:
          "Apoteker berhak menunda atau menolak resep yang tidak memenuhi syarat klinis maupun regulasi.",
      },
    ],
  },
  {
    id: "pembayaran",
    label: "Pembayaran",
    description: "Ketentuan harga akhir, konfirmasi biaya, dan keamanan transaksi.",
    iconName: "credit-card",
    points: [
      {
        title: "Bayar Setelah Verifikasi",
        description:
          "Pesanan resep baru dapat dibayar setelah hasil telaah apoteker dan rincian biaya dikonfirmasi.",
      },
      {
        title: "Harga Transparan",
        description:
          "Total tagihan yang tampil pada halaman checkout sudah mencakup biaya obat resmi dan layanan.",
      },
      {
        title: "Kanal Pembayaran Resmi",
        description:
          "Seluruh transaksi hanya diproses melalui metode pembayaran terverifikasi di platform HopeCare.",
      },
    ],
  },
  {
    id: "pengiriman-ambil",
    label: "Pengiriman & Ambil",
    description: "Prosedur serah terima obat, pengantaran, dan ketentuan retur.",
    iconName: "package-check",
    points: [
      {
        title: "Ambil Tanpa Antre",
        description:
          "Pesanan siap diambil setelah Anda menerima notifikasi selesai verifikasi dan pembayaran.",
      },
      {
        title: "Pemeriksaan Saat Terima",
        description:
          "Pastikan segel kemasan, jenis obat, dan jumlah sesuai label saat menerima pesanan.",
      },
      {
        title: "Retur & Kendala Obat",
        description:
          "Produk farmasi tidak dapat ditukar kembali kecuali terjadi salah kirim atau kemasan rusak saat diterima.",
      },
    ],
  },
];

function TermsTabIcon({ iconName }: { iconName: TermsTabItem["iconName"] }) {
  const cls = "w-6 h-6 text-[#0B57D0] dark:text-blue-400";
  switch (iconName) {
    case "clipboard-check":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "credit-card":
      return <CreditCard className={cls} aria-hidden="true" />;
    case "package-check":
      return <PackageCheck className={cls} aria-hidden="true" />;
    default:
      return <FileCheck2 className={cls} aria-hidden="true" />;
  }
}

export function TermsPageView() {
  const [activeTabId, setActiveTabId] = useState<string>(TERMS_TABS[0].id);
  const activeTab =
    TERMS_TABS.find((tab) => tab.id === activeTabId) ?? TERMS_TABS[0];

  return (
    <main className="relative flex-1 overflow-hidden bg-[#F4F6FA] dark:bg-[#0A0F1C]">
      {/* Subtle soft icy-blue radial ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.32)_0%,rgba(219,234,254,0.14)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.16)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.28)_0%,rgba(219,234,254,0.12)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.14)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-white dark:to-[#0A0F1C]"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-32 pb-20">
        {/* Hero Section (Split Terbalik: Ilustrasi 3D di Kiri, Judul di Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-12">
          <div className="lg:col-span-5">
            <img
              src="/images/terms-agreement-3d.png"
              alt="Ilustrasi 3D syarat dan ketentuan HopeCare Apotek"
              className="w-full max-w-[300px] lg:max-w-[350px] mx-auto h-auto select-none pointer-events-none"
            />
          </div>

          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full bg-[#0B57D0] dark:bg-blue-400"
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Ketentuan Layanan &middot; Berlaku 26 Des 2026
              </span>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-[52px] font-bold text-[#1E293B] dark:text-white tracking-tight leading-tight mt-4">
              Syarat &amp; Ketentuan
            </h1>

            <p className="text-base md:text-lg text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mt-4">
              Aturan utama penggunaan layanan, resep dokter, dan transaksi di
              HopeCare Apotek.
            </p>
          </div>
        </div>

        {/* Centered Segmented Pill Tab Bar */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Kategori Syarat dan Ketentuan"
            className="bg-white dark:bg-[#11192B] rounded-full border border-slate-200/80 dark:border-white/10 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-1.5 inline-flex items-center gap-1 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TERMS_TABS.map((tab) => {
              const isActive = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`terms-panel-${tab.id}`}
                  id={`terms-tab-${tab.id}`}
                  onClick={() => setActiveTabId(tab.id)}
                  className={
                    isActive
                      ? "bg-[#0B57D0] text-white font-semibold rounded-full px-5 py-2.5 text-sm whitespace-nowrap transition-all cursor-pointer"
                      : "text-slate-600 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white font-medium rounded-full px-5 py-2.5 text-sm whitespace-nowrap transition-colors cursor-pointer"
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single 2-Sided Spotlight Card */}
        <div className="max-w-5xl mx-auto mt-8 bg-white dark:bg-[#11192B] rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <motion.div
            key={activeTab.id}
            id={`terms-panel-${activeTab.id}`}
            role="tabpanel"
            aria-labelledby={`terms-tab-${activeTab.id}`}
            initial={{ opacity: 0.92, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 md:grid-cols-12"
          >
              {/* Panel Kiri */}
              <div className="md:col-span-4 p-8 lg:p-10 border-b md:border-b-0 md:border-r border-slate-100 dark:border-white/10 flex flex-col justify-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center mb-5">
                  <TermsTabIcon iconName={activeTab.iconName} />
                </div>
                <h2 className="text-xl font-bold text-[#1E293B] dark:text-white mb-2">
                  {activeTab.label}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {activeTab.description}
                </p>
              </div>

              {/* Panel Kanan */}
              <div className="md:col-span-8 p-8 lg:p-10 flex flex-col justify-center">
                <div className="divide-y divide-slate-100 dark:divide-white/10">
                  {activeTab.points.map((point) => (
                    <div
                      key={point.title}
                      className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <span className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center shrink-0 mt-0.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0B57D0] dark:text-blue-400"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                      <div>
                        <h3 className="text-[15px] font-bold text-[#1E293B] dark:text-white leading-snug">
                          {point.title}
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                          {point.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
          </motion.div>
        </div>

        {/* Tautan Bantuan Ringkas */}
        <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Ada pertanyaan?{" "}
          <Link
            href="/konsultasi"
            className="text-[#0B57D0] dark:text-blue-400 font-medium hover:underline"
          >
            Hubungi kami &rarr;
          </Link>
        </p>
      </div>
    </main>
  );
}
