"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileUp, ShoppingBag, MessageSquare, User } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function CustomerNavbar() {
  const pathname = usePathname();
  const { user, cartCount, setIsCartOpen, openChat, openRxModal } = useHopeCare();

  const initials = user
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : null;

  return (
    <header className="bg-cleanwhite border-b border-slate-100 sticky top-[41px] z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Official Brand Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-12 h-12 rounded-2xl overflow-hidden bg-cleanwhite border border-royal/20 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
            <img
              src="/logo-hopecare.jpeg"
              alt="Logo HopeCare Apotek"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black text-navy tracking-tight">
                hopecare
              </span>
              <span className="text-xl font-extrabold text-cyan tracking-wider">
                APOTEK
              </span>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-royal block -mt-1">
              Digital Telepharmacy
            </span>
          </div>
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden lg:flex items-center gap-1 font-semibold text-sm text-navy">
          <Link
            href="/#catalog-section"
            className={`px-4 py-2 rounded-xl transition ${
              pathname === "/"
                ? "text-royal bg-softblue font-bold"
                : "hover:text-royal hover:bg-softblue"
            }`}
          >
            Katalog Obat
          </Link>
          <button
            type="button"
            onClick={() => openRxModal(null)}
            className="px-4 py-2 rounded-xl hover:text-royal hover:bg-softblue transition"
          >
            Tebus Resep
          </button>
          <button
            type="button"
            onClick={() => openChat("pharmacist_live")}
            className="px-4 py-2 rounded-xl hover:text-royal hover:bg-softblue transition flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5 text-royal" />
            <span>Tanya Apoteker</span>
          </button>
          <Link
            href="/checkout"
            className={`px-4 py-2 rounded-xl transition ${
              pathname === "/checkout"
                ? "text-royal bg-softblue font-bold"
                : "hover:text-royal hover:bg-softblue"
            }`}
          >
            Checkout Langsung
          </Link>
          <Link
            href="/pesanan"
            className={`px-4 py-2 rounded-xl transition ${
              pathname === "/pesanan"
                ? "text-royal bg-softblue font-bold"
                : "hover:text-royal hover:bg-softblue"
            }`}
          >
            Lacak Kiriman
          </Link>
        </nav>

        {/* Right Nav Actions */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => openRxModal(null)}
            className="hidden sm:flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan hover:bg-cyan-hover text-navy font-bold text-sm shadow-sm hover:shadow transition active:scale-95"
          >
            <FileUp className="w-4 h-4" />
            <span>Upload Resep</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Buka Keranjang Belanja"
            className="relative p-2.5 rounded-xl bg-softblue hover:bg-cyan/20 text-navy transition border border-royal/10"
          >
            <ShoppingBag className="w-5 h-5 text-navy" />
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-cyan text-navy text-[11px] font-extrabold flex items-center justify-center shadow tabular-nums">
              {cartCount}
            </span>
          </button>

          {/* Customer Profile / Login Link */}
          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-9 h-9 rounded-xl bg-navy text-cyan flex items-center justify-center font-bold text-xs shadow-inner">
                <span>{initials}</span>
              </div>
              <div className="hidden xl:block text-left">
                <span className="text-xs font-bold text-navy block leading-tight max-w-[130px] truncate">
                  {user.name}
                </span>
                <span className="text-[10px] text-slate-500 block leading-tight">
                  {user.role === "customer" ? "Pasien Terverifikasi" : "Sesi Staff"}
                </span>
              </div>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 pl-2 border-l border-slate-200 text-xs font-bold text-navy hover:text-royal transition"
            >
              <div className="w-9 h-9 rounded-xl bg-softblue border border-royal/20 text-royal flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <span className="hidden xl:inline">Masuk</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
