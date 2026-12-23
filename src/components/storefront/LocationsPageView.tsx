"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MapPin, ArrowLeft, Loader2 } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { BranchLocationCard } from "./BranchLocationCard";

export function LocationsPageView() {
  const { branches, activeBranchId } = useHopeCare();
  const [selectedCode, setSelectedCode] = useState<string>("ALL");

  const filteredBranches =
    selectedCode === "ALL"
      ? branches
      : branches.filter((b) => b.code === selectedCode);

  return (
    <main className="flex-1 bg-[#F4F8FB] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077B6] hover:text-[#0B2545]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight flex items-center gap-2.5">
              <MapPin className="w-6 h-6 text-[#00B4D8] shrink-0" aria-hidden="true" />
              <span>Lokasi Toko &amp; Cabang HopeCare</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Temukan apotek cabang HopeCare terdekat di Semarang dan Yogyakarta.
              Status buka/tutup diperbarui real-time dari operasional masing-masing cabang.
            </p>
          </div>
        </div>

        {/* Branch Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter cabang apotek"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCode === "ALL"}
            onClick={() => setSelectedCode("ALL")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              selectedCode === "ALL"
                ? "bg-[#0B2545] text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:border-[#0077B6]"
            }`}
          >
            Semua Cabang ({branches.length || 3})
          </button>
          {branches.map((b) => {
            const active = selectedCode === b.code;
            const isCurrent = b.id === activeBranchId;
            return (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCode(b.code)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-2 ${
                  active
                    ? "bg-[#0B2545] text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:border-[#0077B6]"
                }`}
              >
                <span>
                  {b.shortName} ({b.code})
                </span>
                {isCurrent && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      active
                        ? "bg-[#00B4D8] text-[#0B2545]"
                        : "bg-[#F4F8FB] text-[#0077B6]"
                    }`}
                  >
                    Aktif
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Branch Cards Grid */}
        {branches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-14 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0077B6]" />
            <span>Memuat lokasi cabang HopeCare...</span>
          </div>
        ) : (
          <div
            className={`grid gap-6 ${
              filteredBranches.length === 1
                ? "grid-cols-1 max-w-2xl"
                : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {filteredBranches.map((branch) => (
              <BranchLocationCard key={branch.id} branch={branch} showMap />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
