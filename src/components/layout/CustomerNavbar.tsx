"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from "framer-motion";
import {
  FileUp,
  ShoppingBag,
  User,
  MapPin,
  Search,
  ChevronDown,
  X,
  LogIn,
  LogOut,
  PackageCheck,
  Pill,
  Thermometer,
  Wind,
  Droplets,
  Zap,
  Baby,
  ShieldAlert,
  Stethoscope,
  FileText,
  Eye,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

const NAVBAR_CATEGORIES = [
  { key: "Semua Produk", label: "Semua Katalog", href: "/katalog", icon: Pill },
  { key: "Tebus Resep", label: "Tebus Resep (Rx)", href: "/unggah-resep", icon: FileText },
  { key: "Demam & Nyeri", label: "Demam & Nyeri", href: "/katalog?gejala=demam", icon: Thermometer },
  { key: "Batuk & Flu", label: "Batuk & Flu", href: "/katalog?gejala=batuk", icon: Wind },
  { key: "Lambung & Pencernaan", label: "Maag & Pencernaan", href: "/katalog?gejala=maag", icon: Droplets },
  { key: "Vitamin & Suplemen", label: "Vitamin & Imun", href: "/katalog?gejala=vitamin", icon: Zap },
  { key: "Ibu & Anak", label: "Ibu & Anak", href: "/katalog?kategori=Ibu+%26+Anak", icon: Baby },
  { key: "Kesehatan Mata", label: "Kesehatan Mata", href: "/katalog?kategori=Kesehatan+Mata", icon: Eye },
  { key: "Obat Resep", label: "Obat Keras (Rx)", href: "/katalog?golongan=keras", icon: ShieldAlert },
  { key: "Alat Kesehatan", label: "Alat Kesehatan", href: "/katalog?kategori=Alat+Kesehatan", icon: Stethoscope },
];

export function CustomerNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    logout,
    branches,
    activeBranch,
    activeBranchId,
    setActiveBranchId,
    cartCount,
    setIsCartOpen,
    catalogSearch,
    setCatalogSearch,
  } = useHopeCare();

  const [scrolled, setScrolled] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catDropdownRef = useRef<HTMLDivElement>(null);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 12);
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setCatOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        catDropdownRef.current &&
        !catDropdownRef.current.contains(e.target as Node)
      ) {
        setCatOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const customerUser = user?.role === "customer" ? user : null;

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  const branchShort = activeBranch?.shortName ?? "Semarang Tengah";

  const initials = customerUser
    ? customerUser.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : null;

  const handleSearchSubmit = () => {
    const q = catalogSearch.trim();
    if (q) {
      router.push(`/katalog?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/katalog");
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header
      className={`sticky top-0 z-40 print-hidden transition-colors duration-150 ${
        scrolled
          ? "backdrop-blur-md bg-[#FFFFFF]/95 shadow-sm border-b border-[#E2E8F0]"
          : "bg-[#FFFFFF] border-b border-[#E2E8F0]"
      }`}
    >
      {/* 1. SINGLE SLIM TOP STRIP */}
      <div className="bg-[#0B2545] text-white text-[11px] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#E0F2FE]">
              <MapPin className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" aria-hidden="true" />
              <span>HopeCare {branchShort}</span>
            </span>

            <span className="text-white/30" aria-hidden="true">|</span>

            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isOpen ? "bg-[#06D6A0] animate-pulse" : "bg-[#FFB703]"
                }`}
              />
              {isOpen ? (
                <span className="text-slate-100 tabular-nums">
                  Buka ({openHours}) &bull;{" "}
                  <span className="text-[#06D6A0] font-semibold">Apoteker On-Duty</span>
                </span>
              ) : (
                <span className="text-[#FEF3C7] tabular-nums">
                  Tutup ({openHours}) &bull; Scheduled Order (proses besok{" "}
                  {activeBranch?.openTime ?? "08:00"} WIB)
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/katalog"
              className={`hidden sm:inline-flex items-center gap-1 py-1 rounded transition-colors duration-150 hover:text-[#22C6E5] ${
                pathname === "/katalog" ? "text-[#22C6E5] font-semibold" : "text-slate-100"
              }`}
            >
              <span>Katalog Obat</span>
            </Link>

            <Link
              href="/pesanan"
              className={`inline-flex items-center gap-1 py-1 rounded transition-colors duration-150 hover:text-[#22C6E5] ${
                pathname === "/pesanan" ? "text-[#22C6E5] font-semibold" : "text-slate-100"
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lacak Pesanan</span>
            </Link>

            {customerUser ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline text-[#E0F2FE]">
                  Halo, <strong className="text-white">{customerUser.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 py-1 rounded text-slate-100 hover:text-white transition-colors duration-150"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 py-1 rounded text-[#E0F2FE] hover:text-white font-medium transition-colors duration-150"
              >
                <LogIn className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
                <span>Masuk / Daftar</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 2. MAIN BAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3 sm:gap-4">
        {/* Official Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group rounded-xl">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#E2E8F0] flex items-center justify-center">
            <img
              src="/logo-hopecare.jpeg"
              alt="Logo HopeCare Apotek"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <div className="hidden md:block">
            <div className="flex items-baseline gap-1 leading-none">
              <span className="text-lg font-extrabold text-[#0B2545] tracking-tight">
                hopecare
              </span>
              <span className="text-sm font-extrabold text-[#0077B6] tracking-wider">
                APOTEK
              </span>
            </div>
            <span className="text-[11px] font-medium tracking-wide text-[#475569] block mt-0.5">
              Apotek Multi-Cabang
            </span>
          </div>
        </Link>

        {/* Kategori Dropdown */}
        <div className="relative hidden md:block shrink-0" ref={catDropdownRef}>
          <button
            type="button"
            aria-expanded={catOpen}
            aria-haspopup="menu"
            aria-controls="navbar-category-menu"
            onClick={() => setCatOpen((prev) => !prev)}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors duration-150 whitespace-nowrap ${
              catOpen
                ? "bg-[#E8F2F8] text-[#0B2545] border-[#0077B6]"
                : "bg-[#F4F9FC] hover:bg-[#E8F2F8] text-[#0B2545] border-[#CBD5E1]"
            }`}
          >
            <span>Kategori</span>
            <ChevronDown
              aria-hidden="true"
              className={`w-3.5 h-3.5 text-[#0B2545] transition-transform duration-150 ${
                catOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {catOpen && (
              <motion.div
                id="navbar-category-menu"
                role="menu"
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-0 mt-2 w-60 rounded-xl bg-[#FFFFFF] shadow-xl border border-[#E2E8F0] p-1.5 z-50"
              >
                {NAVBAR_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <Link
                      key={cat.key}
                      role="menuitem"
                      href={cat.href}
                      onClick={() => setCatOpen(false)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-[#1E293B] hover:bg-[#F4F9FC] hover:text-[#0B2545] flex items-center gap-2.5 transition-colors duration-150"
                    >
                      <Icon className="w-4 h-4 shrink-0 text-[#0077B6]" aria-hidden="true" />
                      <span>{cat.label}</span>
                    </Link>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Wide Search Bar -> routes to /katalog?q=... */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearchSubmit();
          }}
          role="search"
          className="relative flex-1 min-w-0"
        >
          <Search
            className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            aria-label="Cari obat, vitamin, atau gejala"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Cari obat, vitamin, atau gejala..."
            className="w-full min-h-[44px] pl-10 pr-20 py-2 rounded-full bg-[#F4F9FC] hover:bg-[#E8F2F8]/70 focus:bg-[#FFFFFF] text-xs sm:text-sm text-[#0B2545] placeholder:text-[#64748B] border border-[#CBD5E1] focus:border-[#0077B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-1 transition-colors duration-150"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {catalogSearch && (
              <button
                type="button"
                onClick={() => setCatalogSearch("")}
                aria-label="Hapus pencarian"
                className="w-9 h-9 rounded-full text-[#475569] hover:text-[#0B2545] hover:bg-[#E8F2F8] flex items-center justify-center transition-colors duration-150"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 mr-1 rounded-md bg-[#FFFFFF] border border-[#CBD5E1] text-[11px] font-medium text-[#475569]">
              ⌘K
            </kbd>
          </div>
        </form>

        {/* Full-Width Branch Selector Dropdown */}
        <div className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-[#F4F9FC] border border-[#CBD5E1] text-xs shrink-0 focus-within:border-[#0077B6] focus-within:ring-2 focus-within:ring-[#0077B6]">
          <MapPin className="w-3.5 h-3.5 text-[#0077B6] shrink-0" aria-hidden="true" />
          <select
            aria-label="Pilih Cabang HopeCare"
            value={activeBranchId}
            onChange={(e) => setActiveBranchId(e.target.value)}
            className="bg-transparent text-[#0B2545] font-semibold text-xs focus:outline-none cursor-pointer pr-1 whitespace-nowrap"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortName}
              </option>
            ))}
          </select>
        </div>

        {/* Right Actions: Cart + Unggah Resep */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Buka Keranjang Belanja (${cartCount} item)`}
            className="relative w-11 h-11 rounded-full bg-[#F4F9FC] hover:bg-[#E8F2F8] text-[#0B2545] border border-[#CBD5E1] hover:border-[#0077B6] flex items-center justify-center transition-colors duration-150"
          >
            <ShoppingBag className="w-5 h-5 text-[#0B2545]" aria-hidden="true" />
            <AnimatePresence mode="popLayout">
              <motion.span
                key={cartCount}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-[#00B4D8] text-[#0B2545] text-[11px] font-bold flex items-center justify-center shadow-sm tabular-nums ring-2 ring-[#FFFFFF]"
              >
                {cartCount}
              </motion.span>
            </AnimatePresence>
          </button>

          <Link
            href="/unggah-resep"
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-full bg-[#0B2545] hover:bg-[#0A4D7C] text-[#FFFFFF] font-semibold text-xs transition-colors duration-150 whitespace-nowrap"
          >
            <FileUp className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
            <span>Unggah Resep</span>
          </Link>

          {customerUser ? (
            <div
              title={customerUser.name}
              aria-label={`Akun ${customerUser.name}`}
              className="hidden sm:flex lg:hidden w-11 h-11 rounded-full bg-[#0B2545] text-[#FFFFFF] items-center justify-center font-bold text-xs"
            >
              {initials}
            </div>
          ) : (
            <Link
              href="/login"
              aria-label="Masuk ke Akun Pasien"
              className="sm:hidden w-11 h-11 rounded-full bg-[#F4F9FC] border border-[#CBD5E1] text-[#0B2545] flex items-center justify-center"
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
