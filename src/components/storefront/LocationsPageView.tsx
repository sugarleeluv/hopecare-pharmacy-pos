"use client";

import React from "react";
import Image from "next/image";
import { BadgeCheck, Loader2, MapPin } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { OFFICIAL_PHARMACISTS } from "@/lib/pharmacists-config";
import { BranchLocationCard } from "./BranchLocationCard";

export function LocationsPageView() {
  const { branches } = useHopeCare();

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Clean Open Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Cabang HopeCare
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            3 lokasi apotek di Semarang &amp; Yogyakarta
          </p>
        </div>

        {/* 3-Column Branch Cards Grid */}
        {branches.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 py-14 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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

        {/* Tim Apoteker Ber-SIPA Roster */}
        <section
          aria-labelledby="tim-apoteker-heading"
          className="mt-14 pt-10 border-t border-slate-200/70 dark:border-white/10"
        >
          <div className="mb-6">
            <h2
              id="tim-apoteker-heading"
              className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Tim Apoteker Ber-SIPA
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Didampingi apoteker berlisensi resmi untuk verifikasi resep dan
              konsultasi obat
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {OFFICIAL_PHARMACISTS.map((apoteker) => (
              <article
                key={apoteker.id}
                className="rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-4 shadow-[0_4px_16px_rgba(15,23,42,0.03)] flex flex-col"
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-white/5">
                  <Image
                    src={apoteker.photo}
                    alt={apoteker.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    unoptimized
                    className="object-cover object-top"
                  />
                </div>

                <div className="mt-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-start gap-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {apoteker.name}
                      </h3>
                      <BadgeCheck
                        className="w-4 h-4 text-[#0B57D0] dark:text-blue-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs font-medium text-[#0B57D0] dark:text-blue-400 mt-0.5">
                      {apoteker.roleTitle}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <p className="tabular-nums truncate" title={apoteker.sipa}>
                      SIPA: {apoteker.sipa}
                    </p>
                    <p className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                      <span>Cabang {apoteker.branch}</span>
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
