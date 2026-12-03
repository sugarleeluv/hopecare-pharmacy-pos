"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function Footer() {
  const { branches, activeBranch, openChat, openRxModal } = useHopeCare();

  return (
    <footer className="bg-navy text-slate-300 py-12 border-t border-navy-light/40 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
        {/* Brand & Mission */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-cleanwhite flex items-center justify-center">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare Apotek"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <span className="text-lg font-black text-white tracking-tight">
              hopecare <span className="text-cyan">APOTEK</span>
            </span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Harapan Sehat Keluarga, Solusi Tepat dari Apoteker Terpercaya.
            E-Commerce apotek multi-cabang dengan stok real-time, telefarmasi SIPA,
            dan standar mutu CDOB BPOM.
          </p>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-cyan font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Standar CDOB &amp; Akreditasi Kemenkes RI
          </span>
        </div>

        {/* Quick Links */}
        <div className="space-y-2">
          <h4 className="font-extrabold text-white text-sm mb-1">Layanan Pasien</h4>
          <ul className="space-y-1.5 text-slate-400">
            <li>
              <Link href="/#catalog-section" className="hover:text-cyan transition">
                Katalog Obat Bebas &amp; Suplemen
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openRxModal(null)}
                className="hover:text-cyan transition"
              >
                Tebus Resep Dokter Kilat (Rx)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openChat("pharmacist_live")}
                className="hover:text-cyan transition"
              >
                Telekonsultasi Klinis Apoteker
              </button>
            </li>
            <li>
              <Link href="/pesanan" className="hover:text-cyan transition">
                Lacak Status Pesanan &amp; Kiriman
              </Link>
            </li>
          </ul>
        </div>

        {/* Branch Directory */}
        <div className="space-y-2">
          <h4 className="font-extrabold text-white text-sm mb-1">
            Jaringan Cabang HopeCare
          </h4>
          <div className="space-y-2.5 text-slate-400">
            {branches.map((b, idx) => (
              <div key={b.id}>
                <strong className="text-white block">
                  {idx + 1}. {b.name}
                </strong>
                <span>
                  {b.address} &bull; {b.phone}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Legal & SIA */}
        <div className="space-y-3">
          <h4 className="font-extrabold text-white text-sm mb-1">
            Legalitas &amp; Jam Layanan
          </h4>
          <p className="text-slate-400">
            Jam Operasional Reguler:{" "}
            <strong className="text-white">
              {activeBranch
                ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
                : "08:00 - 21:00 WIB"}
            </strong>{" "}
            (Di luar jam buka tersedia Mode Scheduled Order &amp; Chatbot AI).
          </p>
          <div className="p-3 bg-navy-dark rounded-xl border border-navy-light/30 space-y-1">
            <span className="text-cyan font-bold block">Surat Izin Apotek (SIA):</span>
            <span className="text-white block font-mono">
              {activeBranch?.siaNumber ?? "449.1/Apt-SMG/2026"}
            </span>
            <span className="text-slate-400 block text-[10px]">
              Apoteker PJ: {activeBranch?.pharmacistName ?? "apt. Nadia Safira, S.Farm."}
            </span>
          </div>
          <div className="pt-1">
            <Link
              href="/staff/login"
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-cyan transition underline underline-offset-4"
            >
              Portal Login Internal Staff &amp; Apoteker &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 mt-8 border-t border-navy-light/30 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
        <p>&copy; 2026 PT HopeCare Farma Indonesia. Seluruh hak cipta dilindungi.</p>
        <div className="flex gap-4 flex-wrap">
          <span>SIPA: {activeBranch?.sipaNumber ?? "19930412/SIPA_33.74/2022/2041"}</span>
          <span>Perpetual Accounting &amp; POS Integrated</span>
        </div>
      </div>
    </footer>
  );
}
