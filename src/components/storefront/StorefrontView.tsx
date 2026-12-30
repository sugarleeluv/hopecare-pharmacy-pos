"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  OFFICIAL_BRANCHES,
  OFFICIAL_BRANCH_BY_CODE,
  formatWhatsappWaMe,
} from "@/lib/branches-config";

const BRANCH_VISUALS: Record<
  "SMG" | "BYM" | "YK",
  {
    image: string;
    pillLabel: string;
    accentBg: string;
    shortAddress: string;
    displayName: string;
  }
> = {
  SMG: {
    image: "/images/semarang.webp",
    pillLabel: "Semarang Barat",
    accentBg: "bg-[#2563EB]",
    shortAddress: "Jl. Suratmo No. 319d, Manyaran",
    displayName: "Apt. HopeCare Semarang Tengah",
  },
  BYM: {
    image: "/images/semarang%202.webp",
    pillLabel: "Tembalang",
    accentBg: "bg-[#0EA5A4]",
    shortAddress: "Jl. Prof. Soedarto No. 50239",
    displayName: "Apt. HopeCare Banyumanik",
  },
  YK: {
    image: "/images/jogja.webp",
    pillLabel: "Malioboro",
    accentBg: "bg-[#6366F1]",
    shortAddress: "Jl. Malioboro No. 123, Sosromenduran",
    displayName: "Apt. HopeCare Yogyakarta",
  },
};

interface StorefrontViewProps {
  hasLightClay?: boolean;
  hasDarkClay?: boolean;
}

interface BentoCardConfig {
  id: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  href?: string;
  action?: "rx-guide" | "chat-pharmacist";
  floatDelay: number;
}

const BENTO_CARDS: BentoCardConfig[] = [
  {
    id: "tebus-resep",
    title: "Tebus Resep Online",
    description: "Upload foto resep dokter, obat langsung diantar.",
    imageSrc: "/images/bento-resep.webp",
    imageAlt: "Ilustrasi 3D resep dokter, botol obat, dan kamera",
    imageWidth: 2048,
    imageHeight: 2048,
    action: "rx-guide",
    floatDelay: 0,
  },
  {
    id: "konsultasi-apoteker",
    title: "Konsultasi Apoteker",
    description: "Tanya obat & dosis gratis lewat chat.",
    imageSrc: "/images/bento-konsultasi.webp",
    imageAlt: "Ilustrasi 3D gelembung chat konsultasi dan stetoskop",
    imageWidth: 2048,
    imageHeight: 2048,
    action: "chat-pharmacist",
    floatDelay: 0.6,
  },
  {
    id: "katalog-obat",
    title: "Katalog Obat & Vitamin",
    description: "Lengkap & Bergaransi BPOM.",
    imageSrc: "/images/bento-katalog.webp",
    imageAlt: "Ilustrasi 3D botol vitamin, strip obat, dan kapsul",
    imageWidth: 2048,
    imageHeight: 2048,
    href: "/katalog",
    floatDelay: 1.2,
  },
  {
    id: "lacak-pengiriman",
    title: "Antar Cepat & Pick Up",
    description: "Kirim instan ke rumah atau ambil langsung di cabang terdekat.",
    imageSrc: "/images/bento-lacak.webp",
    imageAlt: "Ilustrasi 3D mobil pengantar obat dan stopwatch",
    imageWidth: 2048,
    imageHeight: 2048,
    href: "/cabang",
    floatDelay: 1.8,
  },
];

export function StorefrontView({}: StorefrontViewProps) {
  const { user, branches, activeBranch, openChat } = useHopeCare();
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    video.defaultMuted = true;
    video.muted = true;
    void video.play().catch(() => {});
  }, []);

  const activeBranchWa = formatWhatsappWaMe(
    activeBranch?.whatsapp ||
      activeBranch?.phone ||
      OFFICIAL_BRANCH_BY_CODE.YK.whatsapp
  );

  const displayBranches =
    branches.length > 0
      ? branches
      : OFFICIAL_BRANCHES.map((b) => ({
          id: b.code,
          code: b.code,
          name: b.name,
          shortName: b.shortName,
          address: b.address,
          city: b.city,
          phone: b.phone,
          whatsapp: b.whatsapp,
          operationalHours: b.operationalHours,
          mapsUrl: b.mapsUrl,
          openTime: b.openTime,
          closeTime: b.closeTime,
          isCurrentlyOpen: true,
        }));

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex-1 flex flex-col bg-[var(--surface-canvas)] text-[var(--text-primary)]">
        {/* ================================================================ */}
        {/* 1. FULL-BLEED 3D VIDEO HERO                                      */}
        {/* ================================================================ */}
        <section className="relative w-full min-h-[540px] sm:min-h-[600px] lg:min-h-[640px] bg-gradient-to-b from-[#A8D1EC] via-[#4C84BC] to-[#1D4E89] text-white overflow-hidden flex items-end">
          {/* Full-Bleed Looping Muted Autoplay 3D Background Video */}
          <video
            ref={heroVideoRef}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
          >
            <source src="/video-hopecare.webm" type="video/webm" />
            <source src="/media/video-hopecare.mp4" type="video/mp4" />
          </video>

          {/* Very Light Bottom-Only Vignette for Text Contrast (keeps 3D diorama bright & unobstructed) */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-56 sm:h-64 bg-gradient-to-t from-[#071633]/55 via-[#071633]/18 to-transparent pointer-events-none"
          />

          {/* Lower 2-Column Asymmetric Hero Copy & CTAs */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-36 pb-16 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-8">
              {/* Left Column (7 cols) — Headline Entrance Motion (Zero Delay) */}
              <motion.div
                initial={{ opacity: 0.92, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15, delay: 0, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-7"
              >
                <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-extrabold text-white tracking-[-0.03em] leading-[1.08] drop-shadow-[0_2px_10px_rgba(7,22,51,0.35)]">
                  <span className="block">Apotek terpercaya</span>
                  <span className="block">untuk keluarga Anda.</span>
                </h1>
              </motion.div>

              {/* Right Column (5 cols) — Subtext & CTAs Entrance Motion (Zero Delay) */}
              <motion.div
                initial={{ opacity: 0.92, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.15,
                  delay: 0,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="lg:col-span-5 space-y-6 lg:pb-1"
              >
                <p className="text-sm sm:text-base text-white/95 leading-relaxed max-w-md drop-shadow-[0_1px_6px_rgba(7,22,51,0.35)]">
                  Cek stok obat asli BPOM antar-cabang, tebus resep dokter, atau
                  ambil langsung tanpa antre.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/login"
                    prefetch={true}
                    className="group min-h-[44px] px-6 rounded-full bg-white hover:bg-slate-100 active:scale-[0.98] text-[#0F172A] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                  >
                    <span>Masuk</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/katalog"
                    prefetch={true}
                    className="group min-h-[44px] px-6 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/35 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                  >
                    <span>Belanja Obat</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

      {/* ================================================================ */}
      {/* 2. ROUNDED SHEET: 4-CARD BENTO + 3 BRANCH CARDS                  */}
      {/* ================================================================ */}
      <div className="-mt-8 relative z-10 rounded-t-[28px] bg-[var(--surface-card)] border-t border-black/[0.06] dark:border-white/[0.08]">
        {/* 4-Card Bento Grid */}
        <section
          aria-label="Layanan utama HopeCare Apotek"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-12 lg:py-16"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
            {BENTO_CARDS.map((card) => {
              const innerContent = (
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-2xl bg-[var(--surface-card)] border border-black/[0.08] dark:border-white/[0.1] hover:border-[var(--action-primary)]/45 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.12)] hover:shadow-[0_14px_34px_-12px_rgba(11,87,208,0.18)] p-6 sm:p-7 flex items-center justify-between gap-5 overflow-hidden transition-colors duration-150"
                >
                  <div className="space-y-2 max-w-[54%] text-left">
                    <h2 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-snug group-hover:text-[var(--action-primary)] transition-colors duration-150">
                      {card.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{
                      duration: 4.8,
                      delay: 0,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-28 h-28 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center rounded-xl dark:bg-white/95 dark:p-2"
                  >
                    <Image
                      src={card.imageSrc}
                      alt={card.imageAlt}
                      width={card.imageWidth}
                      height={card.imageHeight}
                      quality={95}
                      unoptimized
                      sizes="(max-width: 768px) 112px, 144px"
                      className="max-w-full max-h-full w-auto h-auto object-contain select-none pointer-events-none"
                    />
                  </motion.div>
                </motion.div>
              );

              if (card.action === "rx-guide") {
                return (
                  <Link
                    key={card.id}
                    prefetch={true}
                    href={
                      user?.role === "customer"
                        ? "/panduan-resep"
                        : "/register?callbackUrl=%2Fpanduan-resep&reason=rx"
                    }
                    className="group block w-full rounded-2xl"
                  >
                    {innerContent}
                  </Link>
                );
              }

              if (card.action === "chat-pharmacist") {
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => openChat("pharmacist_live")}
                    className="group block w-full text-left rounded-2xl"
                  >
                    {innerContent}
                  </button>
                );
              }

              return (
                <Link
                  key={card.id}
                  href={card.href ?? "/katalog"}
                  prefetch={true}
                  className="group block w-full rounded-2xl"
                >
                  {innerContent}
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. SECTION "CABANG KAMI" (3 KARTU 3D CLAY) */}
        <section
          id="cabang-kami"
          aria-labelledby="cabang-kami-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16"
        >
          <div className="text-left">
            <h2
              id="cabang-kami-heading"
              className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Cabang Kami
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums mt-1">
              Buka setiap hari · 08:00–21:00 WIB
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
            {displayBranches.map((branch) => {
              const code = (branch.code as "SMG" | "BYM" | "YK") || "SMG";
              const fallback = OFFICIAL_BRANCH_BY_CODE[code] ?? OFFICIAL_BRANCH_BY_CODE.SMG;
              const visual = BRANCH_VISUALS[code] ?? BRANCH_VISUALS.SMG;
              const mapsUrl = branch.mapsUrl || fallback.mapsUrl;
              const waDigits = formatWhatsappWaMe(
                branch.whatsapp || branch.phone || fallback.whatsapp
              );
              const waUrl = waDigits ? `https://wa.me/${waDigits}` : "#cabang-kami";

              return (
                <article
                  key={branch.id}
                  className="rounded-2xl overflow-hidden bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                  {/* Garis aksen tipis di atas kartu */}
                  <div className={`h-1 w-full ${visual.accentBg}`} aria-hidden="true" />

                  {/* Area Ilustrasi 3D Clay */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-900/50">
                    <Image
                      src={visual.image}
                      alt={visual.displayName}
                      fill
                      className="object-cover select-none pointer-events-none"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      loading="lazy"
                      unoptimized
                    />
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white shadow-sm ${visual.accentBg}`}
                    >
                      {visual.pillLabel}
                    </span>
                  </div>

                  {/* Konten Kartu */}
                  <div className="p-5 flex flex-col flex-1 justify-between gap-5">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {visual.displayName}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {visual.shortAddress}
                      </p>
                    </div>

                    <div className="flex items-center gap-5 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0B57D0] dark:text-blue-400 hover:underline font-medium text-sm"
                      >
                        <span>Google Maps</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>

                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium text-sm transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* ================================================================ */}
      {/* 4. CLOSING CTA BANNER (FLOWS INTO 3D LANDSCAPE FOOTER)           */}
      {/* ================================================================ */}
      <section
        aria-labelledby="closing-cta-heading"
        className="bg-white dark:bg-[#0A0F1C] pt-20 pb-8 overflow-hidden"
      >
        <div className="max-w-3xl mx-auto px-4 text-center relative z-10">
          <h2
            id="closing-cta-heading"
            className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12]"
          >
            Butuh obat hari ini atau mau tanya apoteker?
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-4 max-w-xl mx-auto leading-relaxed">
            Pesan dari rumah, ambil tanpa antre, atau diskusi langsung dengan
            apoteker kami.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openChat("pharmacist_live")}
              className="group bg-[#0B57D0] hover:bg-[#0947AD] active:scale-[0.98] text-white rounded-full px-6 py-3 text-sm font-medium inline-flex items-center gap-2 transition"
            >
              <span>Tanya Apoteker</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <a
              href={activeBranchWa ? `https://wa.me/${activeBranchWa}` : "#cabang-kami"}
              target={activeBranchWa ? "_blank" : undefined}
              rel={activeBranchWa ? "noopener noreferrer" : undefined}
              className="group bg-white dark:bg-white/5 border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 active:scale-[0.98] text-slate-800 dark:text-slate-200 rounded-full px-6 py-3 text-sm font-medium inline-flex items-center gap-2 transition"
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
    </MotionConfig>
  );
}
