"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ExternalLink } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { OFFICIAL_BRANCH_BY_CODE } from "@/lib/branches-config";

export function Footer() {
  const { branches, activeBranch } = useHopeCare();

  const displaySia = activeBranch?.siaNumber ?? "449.3/Apt-YK/2026";
  const displayPharmacist =
    activeBranch?.pharmacistName ?? "apt. Ratna Kusuma, S.Farm.";
  const displaySipa =
    activeBranch?.sipaNumber ?? "19921105/SIPA_34.71/2022/0928";
  const displayHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  return (
    <footer className="bg-[var(--surface-canvas)] text-[var(--text-secondary)] pt-14 pb-28 border-t border-black/[0.08] dark:border-white/[0.1] mt-auto print-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 text-xs leading-relaxed">
        {/* 1. Brand & Mission */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white border border-black/[0.08] flex items-center justify-center shrink-0">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare Apotek"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <span className="text-base font-extrabold text-[var(--text-primary)] tracking-tight">
              HopeCare Apotek
            </span>
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Apotek multi-cabang di Semarang &amp; Yogyakarta. Stok real-time, tebus
            resep tanpa antre.
          </p>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--surface-subtle)] text-[var(--action-primary)] font-semibold text-[11px]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Standar CDOB &amp; Akreditasi Kemenkes RI</span>
          </span>
        </div>

        {/* 2. Layanan Pasien */}
        <div className="space-y-2.5">
          <h4 className="font-bold text-[var(--text-primary)] text-sm">
            Layanan Pasien
          </h4>
          <ul className="space-y-2">
            <li>
              <Link
                href="/katalog"
                className="hover:text-[var(--action-primary)] transition-colors duration-150"
              >
                Katalog Obat &amp; Alat Kesehatan
              </Link>
            </li>
            <li>
              <Link
                href="/lokasi"
                className="hover:text-[var(--action-primary)] transition-colors duration-150"
              >
                Lokasi Toko &amp; Cabang
              </Link>
            </li>
            <li>
              <Link
                href="/unggah-resep"
                className="hover:text-[var(--action-primary)] transition-colors duration-150"
              >
                Tebus Resep Dokter (Rx)
              </Link>
            </li>
            <li>
              <Link
                href="/checkout"
                className="hover:text-[var(--action-primary)] transition-colors duration-150"
              >
                Direct Checkout Cabang
              </Link>
            </li>
            <li>
              <Link
                href="/pesanan"
                className="hover:text-[var(--action-primary)] transition-colors duration-150"
              >
                Lacak Status Pesanan &amp; Kiriman
              </Link>
            </li>
          </ul>
        </div>

        {/* 3. Jaringan Cabang HopeCare */}
        <div className="space-y-2.5">
          <h4 className="font-bold text-[var(--text-primary)] text-sm">
            Jaringan Cabang HopeCare
          </h4>
          <div className="space-y-3">
            {branches.map((b, idx) => {
              const fallback =
                OFFICIAL_BRANCH_BY_CODE[b.code as "SMG" | "BYM" | "YK"] ?? null;
              const mapsUrl = b.mapsUrl || fallback?.mapsUrl || "";
              const wa = b.whatsapp || b.phone || fallback?.whatsapp || "";
              return (
                <div key={b.id} className="space-y-0.5">
                  <strong className="text-[var(--text-primary)] block">
                    {idx + 1}. {b.name}
                  </strong>
                  <span className="tabular-nums block">{b.address}</span>
                  <div className="flex items-center gap-3 flex-wrap pt-0.5">
                    <span className="tabular-nums font-medium text-[var(--text-primary)]">
                      WA {wa}
                    </span>
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--action-primary)] hover:underline font-semibold"
                      >
                        <span>Peta</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
            <Link
              href="/lokasi"
              className="inline-block text-[var(--action-primary)] hover:underline font-semibold pt-1"
            >
              Lihat Semua Lokasi Cabang &rarr;
            </Link>
          </div>
        </div>

        {/* 4. Legalitas & Jam Layanan */}
        <div className="space-y-3">
          <h4 className="font-bold text-[var(--text-primary)] text-sm">
            Legalitas &amp; Jam Layanan
          </h4>
          <p className="leading-relaxed">
            Jam Operasional Reguler:{" "}
            <strong className="text-[var(--text-primary)] tabular-nums">
              {displayHours}
            </strong>{" "}
            (Di luar jam buka tersedia Mode Scheduled Order &amp; Chatbot AI).
          </p>
          <div className="p-3.5 bg-[var(--surface-card)] rounded-xl border border-black/[0.08] dark:border-white/[0.1] space-y-1">
            <span className="text-[var(--action-primary)] font-bold block">
              Surat Izin Apotek (SIA):
            </span>
            <span className="text-[var(--text-primary)] block font-mono font-semibold tabular-nums">
              {displaySia}
            </span>
            <span className="text-[var(--text-secondary)] block text-[11px]">
              Apoteker PJ: {displayPharmacist}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 mt-10 border-t border-black/[0.08] dark:border-white/[0.1] flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
        <p>
          &copy; 2026 PT HopeCare Farma Indonesia. Seluruh hak cipta dilindungi.
        </p>
        <div className="tabular-nums font-medium text-[var(--text-primary)]">
          SIPA: {displaySipa}
        </div>
      </div>
    </footer>
  );
}
