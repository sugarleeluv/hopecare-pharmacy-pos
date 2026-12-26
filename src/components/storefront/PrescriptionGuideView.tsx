"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, ShieldCheck, X } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { LEAD_PHARMACIST } from "@/lib/pharmacists-config";

const STEPS = [
  {
    number: 1,
    title: "Siapkan Resep",
    description: "Lembar resep dokter asli yang utuh dan tidak terpotong.",
  },
  {
    number: 2,
    title: "Unggah Saat Pesan",
    description: "Upload foto resep pada produk Rx atau formulir tebus resep.",
  },
  {
    number: 3,
    title: "Verifikasi Apoteker",
    description: "Apoteker memeriksa legalitas, dosis, dan ketersediaan stok.",
  },
  {
    number: 4,
    title: "Bayar & Terima",
    description: "Obat siap dikirim ke alamat Anda atau diambil di apotek.",
  },
] as const;

const VALID_CHECKLIST = [
  "Informasi dokter, nomor SIP, dan tanggal resep terbaca jelas",
  "Nama dan usia pasien tercantum dengan lengkap",
  "Nama obat, dosis, dan aturan pakai tidak buram",
  "Terdapat tanda tangan dan stempel resmi dokter",
] as const;

const REJECTED_EXAMPLES = [
  {
    key: "kejauhan",
    src: "/images/kejauhan.webp",
    label: "Buram / Terlalu Jauh",
  },
  {
    key: "terpotong",
    src: "/images/terpotong.webp",
    label: "Kertas Terpotong",
  },
  {
    key: "ga-kelihatan",
    src: "/images/ga-kelihatan.webp",
    label: "Gelap / Tertutup Bayangan",
  },
  {
    key: "struk",
    src: "/images/struk.webp",
    label: "Bukan Resep Dokter",
  },
] as const;

const REJECTED_RULES = [
  "Foto yang buram, gelap, terpotong, atau fotokopi tidak dapat diproses",
  "Bukan lembar resep dokter (nota, kuitansi, atau foto kemasan obat)",
] as const;

export function PrescriptionGuideView() {
  const { activeBranch } = useHopeCare();
  const branchName = activeBranch?.shortName ?? "Banyumanik";

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-24">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-1.5"
        >
          <Link
            href="/"
            className="hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors"
          >
            Beranda
          </Link>
          <span>/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Panduan Unggah Resep
          </span>
        </nav>

        {/* 2-Column Asymmetric Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* ============================================================ */}
          {/* KOLOM KIRI (lg:col-span-8): KONTEN EDITORIAL                 */}
          {/* ============================================================ */}
          <div className="lg:col-span-8">
            {/* A. Header Halaman */}
            <header>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Panduan Unggah Resep
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 mb-8 max-w-2xl leading-relaxed">
                Ikuti panduan berikut agar foto resep dokter Anda valid dan
                dapat segera diverifikasi oleh Apoteker.
              </p>
            </header>

            {/* B. Section "Alur Tebus Resep" (Tanpa Card / Kotak) */}
            <section aria-labelledby="alur-tebus-resep-heading">
              <h2
                id="alur-tebus-resep-heading"
                className="text-base font-semibold text-slate-900 dark:text-white mb-5"
              >
                Alur Tebus Resep
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 relative">
                {/* Garis tipis horizontal penghubung bulatan nomor */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute top-4 left-8 right-8 h-px bg-slate-200 dark:bg-white/15 z-0"
                />

                {STEPS.map((step) => (
                  <div key={step.number} className="relative z-10">
                    <div className="w-8 h-8 rounded-full bg-[#0B57D0] text-white text-sm font-semibold flex items-center justify-center mb-3 tabular-nums">
                      {step.number}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-1">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* C. Section "Kriteria & Contoh Foto Resep" */}
            <section aria-labelledby="kriteria-foto-resep-heading">
              <h2
                id="kriteria-foto-resep-heading"
                className="text-base font-semibold text-slate-900 dark:text-white mt-10 mb-4"
              >
                Kriteria &amp; Contoh Foto Resep
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. Kartu Kiri — Contoh Foto yang Benar */}
                <article className="rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40 p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3.5 flex items-center gap-2">
                      <Check
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Contoh Foto yang Benar</span>
                    </h3>

                    {/* Foto Contoh Resep Valid */}
                    <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-emerald-200/60 dark:border-emerald-800/40 bg-white mb-4">
                      <img
                        src="/images/real.webp"
                        alt="Contoh foto resep dokter yang benar dan terbaca jelas"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* 4 Poin Checklist */}
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {VALID_CHECKLIST.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>

                {/* 2. Kartu Kanan — Contoh Foto yang Ditolak */}
                <article className="rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-800/40 p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3.5 flex items-center gap-2">
                      <X
                        className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Contoh Foto yang Ditolak</span>
                    </h3>

                    {/* Grid 2x2 Thumbnail Foto Contoh Ditolak */}
                    <div className="grid grid-cols-2 gap-2.5 mb-4">
                      {REJECTED_EXAMPLES.map((ex) => (
                        <div
                          key={ex.key}
                          className="bg-white dark:bg-[#11192B] rounded-xl border border-rose-200/50 dark:border-rose-800/40 p-2 flex flex-col"
                        >
                          <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-white/5">
                            <img
                              src={ex.src}
                              alt={`Contoh foto ditolak: ${ex.label}`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mt-1.5 text-center leading-tight">
                            {ex.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 2 Poin Larangan */}
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {REJECTED_RULES.map((rule) => (
                      <li key={rule} className="flex items-start gap-2">
                        <X
                          className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-relaxed">{rule}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              </div>
            </section>
          </div>

          {/* ============================================================ */}
          {/* KOLOM KANAN (lg:col-span-4): KARTU STICKY CTA                */}
          {/* ============================================================ */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28">
            <div className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-sm p-6">
              <span className="inline-block text-[11px] font-medium text-[#0B57D0] dark:text-blue-300 bg-[#0B57D0]/10 dark:bg-[#0B57D0]/20 px-2.5 py-1 rounded-full mb-3">
                Layanan Resep Dokter
              </span>

              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Sudah Punya Resep?
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-1.5">
                Unggah foto resep Anda sekarang untuk langsung diperiksa oleh
                Apoteker ber-SIPA di cabang {branchName}.
              </p>

              <Link
                href="/unggah-resep"
                className="w-full mt-5 bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center"
              >
                Unggah Resep Sekarang
              </Link>

              <div className="border-t border-slate-100 dark:border-white/10 my-4" />

              {/* Verifier Pharmacist Strip */}
              <div className="flex items-center gap-3 mb-4 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                <div className="relative w-11 h-11 aspect-square rounded-xl overflow-hidden shrink-0 border border-slate-200/70 dark:border-white/10">
                  <Image
                    src={LEAD_PHARMACIST.photo}
                    alt={LEAD_PHARMACIST.name}
                    fill
                    sizes="44px"
                    unoptimized
                    className="object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {LEAD_PHARMACIST.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    SIPA: {LEAD_PHARMACIST.sipa}
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2 font-medium text-[#0B57D0] dark:text-blue-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Terverifikasi Apoteker ber-SIPA</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    Apoteker aktif (08:00 - 21:00 WIB)
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Estimasi verifikasi: 5-15 menit</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Format: JPG, PNG, PDF (maks. 5 MB)</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
