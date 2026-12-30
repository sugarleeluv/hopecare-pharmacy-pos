"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  PackageCheck,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  OFFICIAL_BRANCH_BY_CODE,
  formatWhatsappWaMe,
} from "@/lib/branches-config";

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Validasi Klinis Utama",
    description:
      "Setiap resep dan keluhan ditelaah langsung oleh Apoteker ber-SIPA sebelum obat disiapkan.",
  },
  {
    icon: PackageCheck,
    title: "Keaslian Terjaga",
    description:
      "Seluruh obat resmi bersumber dari distributor terpercaya dengan penyimpanan terstandar.",
  },
  {
    icon: FileText,
    title: "Alur Transparan",
    description:
      "Kejelasan ketersediaan, aturan pakai, dan rincian biaya disampaikan terbuka sebelum transaksi.",
  },
];

const PHARMACISTS = [
  {
    name: "apt. Nadia Safira, S.Farm.",
    role: "Apoteker Penanggung Jawab",
    image: "/images/pharmacists/nadia.webp",
  },
  {
    name: "apt. Dimas Prasetyo, S.Farm.",
    role: "Apoteker Pendamping",
    image: "/images/pharmacists/dimas.webp",
  },
  {
    name: "apt. Ratna Kusuma, S.Farm.",
    role: "Apoteker Pendamping",
    image: "/images/pharmacists/ratna.webp",
  },
];

export function AboutPageView() {
  const { activeBranch } = useHopeCare();
  const [founderImgError, setFounderImgError] = useState(false);

  const waDigits = formatWhatsappWaMe(
    activeBranch?.whatsapp ||
      activeBranch?.phone ||
      OFFICIAL_BRANCH_BY_CODE.YK.whatsapp
  );
  const contactHref = waDigits ? `https://wa.me/${waDigits}` : "/lokasi";

  return (
    <main className="flex-1 bg-white dark:bg-[#0A0F1C] text-slate-900 dark:text-slate-100">
      {/* 1. Hero Section — "Cerita Kami" (Split-Screen) */}
      <section className="bg-white dark:bg-[#0A0F1C] overflow-hidden">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-2 items-stretch">
          {/* Left: Modern HopeCare Pharmacy Interior Photo */}
          <div className="relative min-h-[300px] sm:min-h-[380px] md:min-h-[520px] lg:min-h-[560px] pt-20 md:pt-0 overflow-hidden bg-slate-50 dark:bg-[#11192B]">
            <img
              src="/images/tentang-hero.webp"
              alt="Interior Apotek Modern HopeCare"
              className="w-full h-full object-cover object-center"
            />
            {/* Soft linear white gradient fade along right edge (desktop) */}
            <div
              aria-hidden="true"
              className="hidden md:block pointer-events-none absolute inset-y-0 right-0 w-2/5 bg-gradient-to-r from-transparent via-white/60 to-white dark:via-[#0A0F1C]/60 dark:to-[#0A0F1C]"
            />
            {/* Subtle bottom fade on mobile stacked layout */}
            <div
              aria-hidden="true"
              className="md:hidden pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent dark:from-[#0A0F1C]"
            />
          </div>

          {/* Right: Editorial Copy */}
          <div className="flex flex-col justify-center px-6 sm:px-10 lg:px-16 xl:px-20 pt-8 md:pt-32 pb-14 md:pb-20">
            <div className="inline-flex items-center gap-3 mb-4">
              <span
                className="w-8 h-[2px] bg-[#0B57D0] dark:bg-blue-400"
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Tentang HopeCare
              </span>
            </div>

            <h1 className="text-5xl md:text-6xl font-bold text-[#0B57D0] dark:text-blue-400 tracking-tight leading-[1.08] mb-5">
              Cerita Kami
            </h1>

            <p className="text-lg md:text-xl text-slate-700 dark:text-slate-300 leading-relaxed max-w-lg">
              Mari berkenalan dengan tim kami mulai dari apotek, pelayanan
              klinis, hingga orang-orang yang berdedikasi mendampingi kesehatan
              Anda!
            </p>
          </div>
        </div>
      </section>

      {/* 2. Section: "Nilai & Komitmen Kami" */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-8">
          Nilai &amp; Komitmen Kami
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VALUES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 rounded-2xl p-6"
              >
                <div className="inline-flex items-center justify-center bg-blue-50 dark:bg-blue-500/10 text-[#0B57D0] dark:text-blue-400 rounded-xl p-2.5 mb-5">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Section: "Sambutan Founder" */}
      <section className="max-w-6xl mx-auto px-6 py-12">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-8">
          Sambutan Founder
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-center">
          <div className="md:col-span-4 flex justify-center md:justify-start">
            <div className="w-44 h-44 sm:w-52 sm:h-52 md:w-56 md:h-56 rounded-full overflow-hidden bg-slate-50 dark:bg-[#11192B] border-2 border-slate-200/80 dark:border-white/10 shadow-sm shrink-0">
              {founderImgError ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-slate-400 dark:text-slate-500">
                  <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-white/5 flex items-center justify-center">
                    <UserRound className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Foto Founder &amp; CEO
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Tambahkan file asli di{" "}
                      <code className="font-mono">public/images/founder.webp</code>
                    </p>
                  </div>
                </div>
              ) : (
                <img
                  src="/images/founder.webp"
                  alt="Eka Aprilia Saputri, Founder & CEO HopeCare Apotek"
                  onError={() => setFounderImgError(true)}
                  className="w-full h-full object-cover object-[50%_38%]"
                />
              )}
            </div>
          </div>

          <div className="md:col-span-8">
            <blockquote className="text-xl md:text-2xl text-slate-800 dark:text-slate-100 font-medium leading-relaxed mb-6">
              &ldquo;Akses kesehatan yang cepat seharusnya tetap aman dan terukur.
              Di HopeCare, setiap kemudahan digital selalu ditopang oleh standar
              kefarmasian yang disiplin.&rdquo;
            </blockquote>
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                Eka Aprilia Saputri
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Founder &amp; CEO, HopeCare Apotek
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Section: "Tim Apoteker Ber-SIPA" */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-8">
          Tim Apoteker Ber-SIPA
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {PHARMACISTS.map((pharmacist) => (
            <article
              key={pharmacist.name}
              className="bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 rounded-2xl p-4"
            >
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800/50 mb-4">
                <img
                  src={pharmacist.image}
                  alt={pharmacist.name}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {pharmacist.name}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {pharmacist.role}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 5. Pre-Footer CTA Section */}
      <section className="bg-white dark:bg-[#0A0F1C]">
        <div className="text-center max-w-2xl mx-auto px-6 pt-16 pb-20">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight mb-4">
            Butuh obat hari ini atau mau tanya apoteker?
          </h2>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
            Pesan dari rumah, ambil tanpa antre, atau diskusi langsung dengan
            apoteker kami.
          </p>

          <div className="flex justify-center gap-3 flex-wrap">
            <Link
              href="/konsultasi"
              className="group bg-[#0B57D0] text-white rounded-full px-6 py-3 text-sm font-medium hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
            >
              <span>Tanya Apoteker</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <a
              href={contactHref}
              target={waDigits ? "_blank" : undefined}
              rel={waDigits ? "noopener noreferrer" : undefined}
              className="group bg-white dark:bg-white/5 border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 rounded-full px-6 py-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-white/10 transition-colors inline-flex items-center gap-2"
            >
              <span>Hubungi Kami</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
