"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function Footer() {
  const { branches, activeBranch } = useHopeCare();

  return (
    <footer className="bg-[#0B2545] text-slate-200 pt-12 pb-24 border-t border-white/10 mt-auto print-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
        {/* Brand & Mission */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#FFFFFF] flex items-center justify-center">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare Apotek"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <span className="text-lg font-black text-white tracking-tight">
              hopecare <span className="text-[#00B4D8]">APOTEK</span>
            </span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            Apotek multi-cabang di Semarang &amp; Yogyakarta. Stok real-time, tebus resep
            tanpa antre.
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#22C6E5] font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            Standar CDOB &amp; Akreditasi Kemenkes RI
          </span>
        </div>

        {/* Quick Links */}
        <div className="space-y-2">
          <h4 className="font-bold text-white text-sm mb-1">Layanan Pasien</h4>
          <ul className="space-y-2 text-slate-200">
            <li>
              <Link href="/katalog" className="hover:text-[#22C6E5] transition-colors duration-150">
                Katalog Obat &amp; Alat Kesehatan
              </Link>
            </li>
            <li>
              <Link href="/unggah-resep" className="hover:text-[#22C6E5] transition-colors duration-150">
                Tebus Resep Dokter (Rx)
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-[#22C6E5] transition-colors duration-150">
                Direct Checkout Cabang
              </Link>
            </li>
            <li>
              <Link href="/pesanan" className="hover:text-[#22C6E5] transition-colors duration-150">
                Lacak Status Pesanan &amp; Kiriman
              </Link>
            </li>
          </ul>
        </div>

        {/* Branch Directory */}
        <div className="space-y-2">
          <h4 className="font-bold text-white text-sm mb-1">
            Jaringan Cabang HopeCare
          </h4>
          <div className="space-y-2.5 text-slate-300">
            {branches.map((b, idx) => (
              <div key={b.id}>
                <strong className="text-white block">
                  {idx + 1}. {b.name}
                </strong>
                <span className="tabular-nums">
                  {b.address} &bull; {b.phone}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Legal & SIA */}
        <div className="space-y-3">
          <h4 className="font-bold text-white text-sm mb-1">
            Legalitas &amp; Jam Layanan
          </h4>
          <p className="text-slate-300 leading-relaxed">
            Jam Operasional Reguler:{" "}
            <strong className="text-white tabular-nums">
              {activeBranch
                ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
                : "08:00 - 21:00 WIB"}
            </strong>{" "}
            (Di luar jam buka tersedia Mode Scheduled Order &amp; Chatbot AI).
          </p>
          <div className="p-3 bg-[#07182C] rounded-xl border border-[#0A4D7C]/50 space-y-1">
            <span className="text-[#22C6E5] font-bold block">Surat Izin Apotek (SIA):</span>
            <span className="text-white block font-mono tabular-nums">
              {activeBranch?.siaNumber ?? "449.1/Apt-SMG/2026"}
            </span>
            <span className="text-slate-300 block text-[11px]">
              Apoteker PJ: {activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 mt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-300 gap-2">
        <p>&copy; 2026 PT HopeCare Farma Indonesia. Seluruh hak cipta dilindungi.</p>
        <div className="flex gap-4 flex-wrap tabular-nums">
          <span>SIPA: {activeBranch?.sipaNumber ?? "19930412/SIPA_33.74/2022/2041"}</span>
        </div>
      </div>
    </footer>
  );
}
