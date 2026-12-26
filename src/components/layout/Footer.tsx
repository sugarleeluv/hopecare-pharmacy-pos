"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Instagram, MessageCircle, Youtube } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import {
  OFFICIAL_BRANCH_BY_CODE,
  formatWhatsappWaMe,
} from "@/lib/branches-config";

function TikTokIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

export function Footer() {
  const { activeBranch, openChat } = useHopeCare();

  const waDigits = formatWhatsappWaMe(
    activeBranch?.whatsapp ||
      activeBranch?.phone ||
      OFFICIAL_BRANCH_BY_CODE.YK.whatsapp
  );
  const waHref = waDigits ? `https://wa.me/${waDigits}` : "/lokasi";
  const karierHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        "Halo HopeCare Apotek, saya tertarik menanyakan informasi karier."
      )}`
    : "/lokasi";

  const linkClass =
    "text-xs text-slate-600 dark:text-slate-400 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors";

  return (
    <footer className="relative overflow-hidden pt-48 sm:pt-64 md:pt-72 px-4 sm:px-6 lg:px-8 mt-auto print-hidden bg-white dark:bg-[#0A0F1C]">
      {/* 3D Hills & HopeCare Pharmacy Wallpaper Background */}
      <Image
        src="/images/cta.webp"
        alt=""
        fill
        sizes="100vw"
        loading="lazy"
        unoptimized
        aria-hidden="true"
        className="object-cover object-top select-none pointer-events-none"
      />

      {/* Smooth top blend with page background (Light & Dark Mode) */}
      <div
        aria-hidden="true"
        className="dark:hidden absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white via-white/60 to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="hidden dark:block absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0A0F1C] via-[#0A0F1C]/70 to-transparent pointer-events-none"
      />

      {/* Clay-Style Curved White Footer Card */}
      <div className="relative z-10 mx-auto max-w-5xl rounded-t-[32px] bg-white dark:bg-[#11192B] px-8 pt-10 pb-20 sm:pb-6 sm:px-12 sm:pt-12 shadow-[0_-10px_40px_rgba(15,23,42,0.06)] border-x border-t border-slate-200/60 dark:border-white/10">
        {/* 4-Column Main Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10">
          {/* Kolom 1 — LAYANAN */}
          <div>
            <h4 className="text-[11px] font-bold tracking-wider text-slate-900 dark:text-white uppercase mb-4">
              LAYANAN
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/katalog" className={linkClass}>
                  Katalog Obat
                </Link>
              </li>
              <li>
                <Link href="/unggah-resep" className={linkClass}>
                  Tebus Resep Dokter
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openChat("pharmacist_live")}
                  className={`${linkClass} text-left`}
                >
                  Konsultasi Apoteker
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openChat("chatbot")}
                  className={`${linkClass} text-left`}
                >
                  Tanya Hopy
                </button>
              </li>
            </ul>
          </div>

          {/* Kolom 2 — CABANG KAMI */}
          <div>
            <h4 className="text-[11px] font-bold tracking-wider text-slate-900 dark:text-white uppercase mb-4">
              CABANG KAMI
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Semarang Tengah
                </Link>
              </li>
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Banyumanik
                </Link>
              </li>
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Yogyakarta
                </Link>
              </li>
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Jam Operasional
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3 — INFORMASI */}
          <div>
            <h4 className="text-[11px] font-bold tracking-wider text-slate-900 dark:text-white uppercase mb-4">
              INFORMASI
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/#cabang-kami" className={linkClass}>
                  Tentang HopeCare
                </Link>
              </li>
              <li>
                <a
                  href={karierHref}
                  target={waDigits ? "_blank" : undefined}
                  rel={waDigits ? "noopener noreferrer" : undefined}
                  className={linkClass}
                >
                  Karier
                </a>
              </li>
              <li>
                <Link href="/panduan-resep" className={linkClass}>
                  Panduan Tebus Resep
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openChat("chatbot")}
                  className={`${linkClass} text-left`}
                >
                  FAQ
                </button>
              </li>
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Kebijakan Privasi
                </Link>
              </li>
              <li>
                <Link href="/lokasi" className={linkClass}>
                  Syarat &amp; Ketentuan
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 4 — IKUTI KAMI */}
          <div>
            <h4 className="text-[11px] font-bold tracking-wider text-slate-900 dark:text-white uppercase mb-4">
              IKUTI KAMI
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="https://instagram.com/hopecare.apotek"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-2`}
                >
                  <Instagram
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>@hopecare.apotek</span>
                </a>
              </li>
              <li>
                <a
                  href="https://tiktok.com/@hopecare.apotek"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-2`}
                >
                  <TikTokIcon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>@hopecare.apotek</span>
                </a>
              </li>
              <li>
                <a
                  href={waHref}
                  target={waDigits ? "_blank" : undefined}
                  rel={waDigits ? "noopener noreferrer" : undefined}
                  className={`${linkClass} inline-flex items-center gap-2`}
                >
                  <MessageCircle
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>WhatsApp Apoteker</span>
                </a>
              </li>
              <li>
                <a
                  href="https://youtube.com/@hopecare.apotek"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-2`}
                >
                  <Youtube
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>HopeCare Apotek</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-100 dark:border-white/10 pt-5 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-400">
            &copy; 2026 HopeCare Apotek
          </p>
        </div>
      </div>
    </footer>
  );
}
