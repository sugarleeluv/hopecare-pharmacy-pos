"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function CheckoutNavbar() {
  const { activeBranch } = useHopeCare();

  return (
    <header className="bg-[#FFFFFF] border-b border-[#E2E8F0] sticky top-0 z-40 print-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Official Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 rounded-xl">
          <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#E2E8F0] flex items-center justify-center">
            <img
              src="/logo-hopecare.jpeg"
              alt="Logo HopeCare Apotek"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <div className="flex items-baseline gap-1 leading-none">
            <span className="text-lg font-extrabold text-[#0B2545] tracking-tight">
              hopecare
            </span>
            <span className="text-sm font-extrabold text-[#0077B6] tracking-wider">
              APOTEK
            </span>
          </div>
        </Link>

        {/* Right: Back link & concise branch label */}
        <div className="flex items-center gap-4 text-xs">
          <Link
            href="/katalog"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 rounded-lg text-[#475569] hover:text-[#0B2545] font-semibold transition-colors duration-150"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Katalog</span>
          </Link>
          <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">|</span>
          <span className="hidden sm:inline font-semibold text-[#0B2545]">
            Cabang {activeBranch?.shortName ?? "Semarang Tengah"}
          </span>
        </div>
      </div>
    </header>
  );
}
