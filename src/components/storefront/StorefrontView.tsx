"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  OFFICIAL_BRANCHES,
  OFFICIAL_BRANCH_BY_CODE,
} from "@/lib/branches-config";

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
  action?: "rx-modal" | "chat-pharmacist";
  floatDelay: number;
}

const BENTO_CARDS: BentoCardConfig[] = [
  {
    id: "tebus-resep",
    title: "Tebus Resep Online",
    description: "Upload foto resep dokter, obat langsung diantar.",
    imageSrc: "/images/bento-resep.webp",
    imageAlt: "Ilustrasi 3D resep dokter, botol obat, dan kamera",
    imageWidth: 360,
    imageHeight: 308,
    action: "rx-modal",
    floatDelay: 0,
  },
  {
    id: "konsultasi-apoteker",
    title: "Konsultasi Apoteker",
    description: "Tanya obat & dosis gratis lewat chat.",
    imageSrc: "/images/bento-konsultasi.webp",
    imageAlt: "Ilustrasi 3D gelembung chat konsultasi dan stetoskop",
    imageWidth: 360,
    imageHeight: 289,
    action: "chat-pharmacist",
    floatDelay: 0.6,
  },
  {
    id: "katalog-obat",
    title: "Katalog Obat & Vitamin",
    description: "Lengkap & Bergaransi BPOM.",
    imageSrc: "/images/bento-katalog.webp",
    imageAlt: "Ilustrasi 3D botol vitamin, strip obat, dan kapsul",
    imageWidth: 360,
    imageHeight: 284,
    href: "/katalog",
    floatDelay: 1.2,
  },
  {
    id: "lacak-pengiriman",
    title: "Lacak Pengiriman",
    description: "Pengiriman kilat langsung ke rumah.",
    imageSrc: "/images/bento-lacak.webp",
    imageAlt: "Ilustrasi 3D mobil pengantar obat dan stopwatch",
    imageWidth: 380,
    imageHeight: 303,
    href: "/pesanan",
    floatDelay: 1.8,
  },
];

export function StorefrontView({}: StorefrontViewProps) {
  const { branches, openRxModal, openChat } = useHopeCare();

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
        {/* 1. FULL-BLEED VIDEO HERO WITH POSTER FALLBACK                    */}
        {/* ================================================================ */}
        <section className="relative w-full min-h-[540px] sm:min-h-[600px] lg:min-h-[640px] bg-[var(--hero-blue-base)] text-white overflow-hidden flex items-end">
          {/* High-Priority Uncompressed Poster Image Fallback */}
          <Image
            src="/images/3d/hero-poster.jpg"
            alt=""
            fill
            priority
            quality={100}
            unoptimized
            sizes="100vw"
            aria-hidden="true"
            className="object-cover object-center select-none pointer-events-none"
          />

          {/* Full-Bleed Looping Muted Autoplay Background Video */}
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster="/images/3d/hero-poster.jpg"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
          >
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
              {/* Left Column (7 cols) — Headline Entrance Motion */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-7"
              >
                <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-extrabold text-white tracking-[-0.03em] leading-[1.08] drop-shadow-[0_2px_10px_rgba(7,22,51,0.35)]">
                  <span className="block">Apotek terpercaya</span>
                  <span className="block">untuk keluarga Anda.</span>
                </h1>
              </motion.div>

              {/* Right Column (5 cols) — Subtext & CTAs Entrance Motion */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.45,
                  delay: 0.08,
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
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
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
                      delay: card.floatDelay,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-28 h-24 sm:w-40 sm:h-32 shrink-0 flex items-center justify-center rounded-xl dark:bg-white/95 dark:p-2"
                  >
                    <Image
                      src={card.imageSrc}
                      alt={card.imageAlt}
                      width={card.imageWidth}
                      height={card.imageHeight}
                      quality={95}
                      unoptimized
                      sizes="(max-width: 768px) 112px, 160px"
                      className="max-w-full max-h-full w-auto h-auto object-contain select-none pointer-events-none"
                    />
                  </motion.div>
                </motion.div>
              );

              if (card.action === "rx-modal") {
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => openRxModal(null)}
                    className="group block w-full text-left rounded-2xl"
                  >
                    {innerContent}
                  </button>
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
                  className="group block w-full rounded-2xl"
                >
                  {innerContent}
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3 Branch Cards: Cabang Terdekat Kami */}
        <section
          aria-labelledby="cabang-terdekat-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2
              id="cabang-terdekat-heading"
              className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight leading-snug"
            >
              Cabang Terdekat Kami
            </h2>

            <Link
              href="/lokasi"
              className="group min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--action-primary)] hover:underline underline-offset-4 self-start sm:self-auto"
            >
              <span>Lihat Peta &amp; Detail Cabang</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
            {displayBranches.map((branch) => {
              const fallback =
                OFFICIAL_BRANCH_BY_CODE[branch.code as "SMG" | "BYM" | "YK"] ??
                null;
              const address = branch.address || fallback?.address || "";
              const mapsUrl = branch.mapsUrl || fallback?.mapsUrl || "";
              const hours =
                branch.operationalHours ||
                `${branch.openTime || "08:00"} - ${branch.closeTime || "21:00"} WIB`;
              const branchOpen = branch.isCurrentlyOpen ?? true;

              return (
                <motion.article
                  key={branch.id}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-2xl bg-[var(--surface-card)] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_6px_22px_-12px_rgba(15,23,42,0.1)] p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-14 h-14 rounded-xl bg-[var(--surface-subtle)] dark:bg-white/95 p-1.5 flex items-center justify-center shrink-0">
                        <Image
                          src="/images/branch-clay-icon.webp"
                          alt={`Ikon apotek cabang ${branch.shortName}`}
                          width={160}
                          height={145}
                          quality={95}
                          unoptimized
                          sizes="56px"
                          className="max-w-full max-h-full w-auto h-auto object-contain select-none pointer-events-none"
                        />
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          branchOpen
                            ? "bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {branchOpen ? (
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{branchOpen ? "Buka" : "Tutup"}</span>
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-extrabold text-[var(--text-primary)] tracking-tight leading-snug">
                        {branch.shortName}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {address}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                      <Clock
                        className="w-3.5 h-3.5 text-[var(--action-primary)] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{hours}</span>
                    </div>
                  </div>

                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] w-full px-4 rounded-xl border border-[var(--border-control)]/60 hover:border-[var(--action-primary)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-[var(--text-primary)] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors duration-150"
                    >
                      <MapPin
                        className="w-4 h-4 text-[var(--action-primary)] shrink-0"
                        aria-hidden="true"
                      />
                      <span>Google Maps</span>
                      <ExternalLink
                        className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <Link
                      href="/lokasi"
                      className="min-h-[44px] w-full px-4 rounded-xl border border-[var(--border-control)]/60 hover:border-[var(--action-primary)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)] text-[var(--text-primary)] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors duration-150"
                    >
                      <MapPin
                        className="w-4 h-4 text-[var(--action-primary)] shrink-0"
                        aria-hidden="true"
                      />
                      <span>Lihat Lokasi</span>
                    </Link>
                  )}
                </motion.article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
    </MotionConfig>
  );
}
