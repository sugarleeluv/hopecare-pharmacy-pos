"use client";

import React from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import { Loader2, MapPin } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { BranchLocationCard } from "./BranchLocationCard";

export function LocationsPageView() {
  const { branches } = useHopeCare();

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex-1 flex flex-col bg-[var(--surface-canvas)] dark:bg-[#0A0F1C]">
        {/* ============================================================ */}
        {/* 1. 3D CLAYMORPHISM HERO HEADER BAND                          */}
        {/* ============================================================ */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0B3D91] via-[#0B57D0] to-[#1D6FF2] dark:from-[#071633] dark:via-[#0B234D] dark:to-[#10306B] text-white pt-8 sm:pt-10 pb-14 px-4 sm:px-6 lg:px-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full bg-sky-300/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 right-10 w-80 h-80 rounded-full bg-white/15 blur-3xl"
          />

          <div className="relative z-10 max-w-7xl mx-auto space-y-4">
            {/* Breadcrumbs */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-white/75"
            >
              <Link
                href="/"
                className="hover:text-white transition-colors font-medium"
              >
                Beranda
              </Link>
              <span>/</span>
              <span className="font-semibold text-white">Cabang</span>
            </nav>

            <div className="flex items-center gap-3.5 sm:gap-4">
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{
                  duration: 4.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="flex w-12 h-12 sm:w-14 sm:h-14 rounded-[18px] sm:rounded-[20px] bg-white/15 backdrop-blur-md border border-white/25 text-white items-center justify-center shrink-0 shadow-[0_14px_28px_-8px_rgba(7,22,51,0.45),inset_0_2px_4px_rgba(255,255,255,0.35)]"
              >
                <MapPin className="w-6 h-6 sm:w-7 sm:h-7 text-white" aria-hidden="true" />
              </motion.div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(7,22,51,0.28)]">
                  Cabang HopeCare
                </h1>
                <p className="text-xs sm:text-sm text-white/85 mt-1">
                  3 lokasi apotek di Semarang &amp; Yogyakarta
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 2. ROUNDED 3D CLAY SHEET: BRANCH CARDS + TIM APOTEKER        */}
        {/* ============================================================ */}
        <div className="-mt-7 relative z-10 flex-1 rounded-t-[28px] bg-[#F3F6FB] dark:bg-[#0A0F1C] border-t border-white/70 dark:border-white/10 shadow-[0_-10px_30px_-10px_rgba(7,22,51,0.16)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            {/* 3-Column 3D Clay Branch Cards Grid */}
            {branches.length === 0 ? (
              <div className="rounded-[26px] bg-white dark:bg-[#11192B] border border-white/90 dark:border-white/10 py-14 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 shadow-[0_14px_32px_-12px_rgba(11,87,208,0.12),inset_0_2px_4px_rgba(255,255,255,0.95)]">
                <Loader2
                  className="w-4 h-4 animate-spin text-[#0B57D0]"
                  aria-hidden="true"
                />
                <span>Memuat lokasi cabang HopeCare...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {branches.map((branch) => (
                  <BranchLocationCard key={branch.id} branch={branch} showMap />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
