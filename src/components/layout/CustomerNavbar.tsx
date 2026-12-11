"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from "framer-motion";
import {
  FileUp,
  ShoppingBag,
  MessageSquare,
  User,
  MapPin,
  Clock,
  Search,
  ChevronDown,
  X,
  LogIn,
  LogOut,
  LayoutDashboard,
  AlertTriangle,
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
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

const NAVBAR_CATEGORIES = [
  { key: "Semua Produk", label: "Semua Produk", icon: Pill },
  { key: "Tebus Resep", label: "Tebus Resep", icon: FileText, isRxModal: true },
  { key: "Demam & Nyeri", label: "Demam & Nyeri", icon: Thermometer },
  { key: "Batuk & Flu", label: "Batuk & Flu", icon: Wind },
  { key: "Lambung & Pencernaan", label: "Maag & Lambung", icon: Droplets },
  { key: "Vitamin & Suplemen", label: "Vitamin & Imunitas", icon: Zap },
  { key: "Ibu & Anak", label: "Ibu & Anak", icon: Baby },
  { key: "Obat Resep", label: "Obat Resep (Rx)", icon: ShieldAlert },
  { key: "Alat Kesehatan", label: "Alat Kesehatan", icon: Stethoscope },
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
    toggleActiveBranchOpen,
    cartCount,
    setIsCartOpen,
    openChat,
    openRxModal,
    catalogSearch,
    setCatalogSearch,
    catalogCategory,
    setCatalogCategory,
  } = useHopeCare();

  const [scrolled, setScrolled] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catDropdownRef = useRef<HTMLDivElement>(null);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 12);
  });

  // Cmd+K / Ctrl+K shortcut to focus search bar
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

  // Close category dropdown when clicking outside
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

  const isStaff =
    user?.role === "pharmacist" ||
    user?.role === "cashier_admin" ||
    user?.role === "super_admin";
  const canToggleHours =
    user?.role === "super_admin" || user?.role === "cashier_admin";
  const isBranchLocked =
    (user?.role === "pharmacist" || user?.role === "cashier_admin") &&
    Boolean(user.branchId);

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  const branchDisplay = activeBranch
    ? `${activeBranch.name.replace(/\s*\([^)]*\)/, "")} • ${activeBranch.shortName}`
    : "Apt. HopeCare Diponegoro • Semarang";

  const initials = user
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : null;

  const navigateToCatalog = () => {
    if (pathname !== "/") {
      router.push("/#catalog-section");
      return;
    }
    const el = document.getElementById("catalog-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleSelectCategory = (key: string, isRxModal?: boolean) => {
    setCatOpen(false);
    if (isRxModal) {
      openRxModal(null);
      return;
    }
    setCatalogCategory(key);
    navigateToCatalog();
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? "backdrop-blur-md bg-white/95 shadow-[0_2px_16px_-2px_rgba(11,59,96,0.08)] border-b border-slate-200/80"
          : "bg-white border-b border-slate-200/70"
      }`}
    >
      {/* 1. TOP STRIP TIPIS */}
      <div className="bg-[#0B3B60] text-white/95 text-[11px] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Branch Name, Operating Hours, Apoteker On-Duty */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-medium text-sky-100">
              <MapPin className="w-3 h-3 text-[#00A8C6] shrink-0" />
              <span className="truncate max-w-[230px] sm:max-w-none">{branchDisplay}</span>
            </span>

            <span className="hidden sm:inline text-white/25">|</span>

            <span className="hidden sm:inline-flex items-center gap-1 text-slate-200 tabular-nums">
              <Clock className="w-3 h-3 text-[#00A8C6]" />
              <span>Jam Buka: {openHours}</span>
            </span>

            <span className="hidden md:inline text-white/25">|</span>

            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span
                className={`w-2 h-2 rounded-full ${
                  isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                }`}
              />
              <span className={isOpen ? "text-emerald-300" : "text-amber-300"}>
                {isOpen
                  ? "Apoteker On-Duty"
                  : `Tutup • Scheduled Order (${activeBranch?.openTime ?? "08:00"} WIB)`}
              </span>
            </span>

            {canToggleHours && (
              <button
                type="button"
                onClick={toggleActiveBranchOpen}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-sky-100 font-medium transition text-[10px]"
              >
                <Clock className="w-2.5 h-2.5 text-[#00A8C6]" />
                <span>Ubah Buka/Tutup</span>
              </button>
            )}
          </div>

          {/* Right: Tracking & Auth */}
          <div className="flex items-center gap-3">
            <Link
              href="/pesanan"
              className={`inline-flex items-center gap-1 transition hover:text-[#00A8C6] ${
                pathname === "/pesanan" ? "text-[#00A8C6] font-semibold" : "text-slate-200"
              }`}
            >
              <PackageCheck className="w-3 h-3" />
              <span>Lacak Pesanan</span>
            </Link>

            {isStaff ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00A8C6] text-[#0B3B60] font-bold hover:bg-sky-300 transition"
                >
                  <LayoutDashboard className="w-3 h-3" />
                  <span>Portal Staff</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 text-slate-200 hover:text-white transition"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-sky-200">
                  Halo, <strong className="text-white">{user.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 text-slate-200 hover:text-white transition"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-sky-100 hover:text-white font-semibold transition"
              >
                <LogIn className="w-3 h-3 text-[#00A8C6]" />
                <span>Masuk / Daftar</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Non-24h Closed Strip (Visible only when branch is closed) */}
      {!isOpen && (
        <div className="bg-amber-50 border-b border-amber-200 text-[#0B3B60] text-[11px] py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                Cabang <strong>{activeBranch?.shortName}</strong> sedang tutup ({openHours}). Pesanan diproses sebagai{" "}
                <strong>Scheduled Order</strong> besok pukul {activeBranch?.openTime ?? "08:00"} WIB.
              </span>
            </div>
            <span className="hidden md:inline px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900 font-bold text-[10px]">
              Chatbot AI 24 Jam
            </span>
          </div>
        </div>
      )}

      {/* 2. MAIN MARKETPLACE BAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3 lg:gap-4">
        {/* Authentic HOPECARE Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-white border border-slate-200 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
            <img
              src="/logo-hopecare.jpeg"
              alt="Logo HopeCare Apotek"
              className="w-full h-full object-cover scale-125"
            />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-baseline gap-1 leading-none">
              <span className="text-xl font-black text-[#0B3B60] tracking-tight">
                hopecare
              </span>
              <span className="text-base font-extrabold text-[#00A8C6] tracking-wider">
                APOTEK
              </span>
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-[#0A4D7C] uppercase block mt-0.5">
              Digital Telepharmacy
            </span>
          </div>
        </Link>

        {/* Kategori Dropdown */}
        <div className="relative hidden md:block shrink-0" ref={catDropdownRef}>
          <button
            type="button"
            onClick={() => setCatOpen((prev) => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
              catOpen || catalogCategory !== "Semua Produk"
                ? "bg-sky-50 text-[#0B3B60] border-[#00A8C6]/50"
                : "bg-[#F8FAFC] hover:bg-slate-100 text-[#0B3B60] border-slate-200/80"
            }`}
          >
            <span>
              {catalogCategory === "Semua Produk" ? "Kategori" : catalogCategory}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#0A4D7C] transition-transform ${
                catOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {catOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="absolute left-0 mt-2 w-60 rounded-2xl bg-white shadow-xl border border-slate-200/80 p-1.5 z-50"
              >
                {NAVBAR_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = catalogCategory === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => handleSelectCategory(cat.key, cat.isRxModal)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 transition text-left ${
                        isSelected
                          ? "bg-[#0B3B60] text-white font-semibold"
                          : "text-slate-700 hover:bg-sky-50 hover:text-[#0B3B60]"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? "text-[#00A8C6]" : "text-[#0A4D7C]"
                        }`}
                      />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Wide Search Bar with Cmd+K Shortcut */}
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-[#0A4D7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                navigateToCatalog();
              }
            }}
            placeholder="Cari obat, vitamin, atau gejala (mis. demam, maag)..."
            className="w-full pl-10 pr-20 py-2 sm:py-2.5 rounded-full bg-[#F8FAFC] hover:bg-slate-100/80 focus:bg-white text-xs sm:text-sm text-[#0B3B60] placeholder:text-slate-400 border border-slate-200/90 focus:border-[#00A8C6] focus:outline-none focus:ring-2 focus:ring-[#00A8C6]/20 transition"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {catalogSearch && (
              <button
                type="button"
                onClick={() => setCatalogSearch("")}
                aria-label="Hapus pencarian"
                className="p-1 rounded-full text-slate-400 hover:text-[#0B3B60] hover:bg-slate-200/60 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-400 shadow-sm">
              ⌘K
            </kbd>
          </div>
        </div>

        {/* Active Branch Selector Pill */}
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#F8FAFC] border border-slate-200/80 text-xs shrink-0">
          <MapPin className="w-3.5 h-3.5 text-[#00A8C6] shrink-0" />
          {isBranchLocked ? (
            <span className="font-semibold text-[#0B3B60] pr-1">
              {activeBranch?.shortName ?? "Semarang Tengah"}
            </span>
          ) : (
            <select
              aria-label="Pilih Cabang HopeCare"
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="bg-transparent text-[#0B3B60] font-semibold text-xs focus:outline-none cursor-pointer pr-1 max-w-[140px]"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.shortName}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Right Actions: Cart + Outline Tanya Apoteker + Primary Unggah Resep */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Mobile branch quick switch */}
          {!isBranchLocked && branches.length > 0 && (
            <select
              aria-label="Pilih Cabang"
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="xl:hidden px-2 py-1.5 rounded-full bg-[#F8FAFC] border border-slate-200 text-[11px] font-semibold text-[#0B3B60] focus:outline-none max-w-[105px] truncate"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.shortName}
                </option>
              ))}
            </select>
          )}

          {/* Cart Button with Spring Pop Counter */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setIsCartOpen(true)}
            aria-label="Buka Keranjang Belanja"
            className="relative p-2.5 rounded-full bg-[#F8FAFC] hover:bg-sky-50 text-[#0B3B60] border border-slate-200/90 hover:border-[#00A8C6]/50 transition"
          >
            <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-[#0B3B60]" />
            <AnimatePresence mode="popLayout">
              <motion.span
                key={cartCount}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 22 }}
                className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#00A8C6] text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm tabular-nums ring-2 ring-white"
              >
                {cartCount}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          {/* Outline Tanya Apoteker */}
          <button
            type="button"
            onClick={() => openChat("pharmacist_live")}
            className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#0B3B60]/25 hover:border-[#0B3B60] bg-white hover:bg-[#F8FAFC] text-[#0B3B60] font-semibold text-xs transition active:scale-95"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#0A4D7C]" />
            <span>Tanya Apoteker</span>
          </button>

          {/* Primary Rounded-Full Unggah Resep */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => openRxModal(null)}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B3B60] hover:bg-[#0A4D7C] text-white font-semibold text-xs shadow-sm hover:shadow transition"
          >
            <FileUp className="w-3.5 h-3.5 text-[#00A8C6]" />
            <span>Unggah Resep</span>
          </motion.button>

          {/* User Avatar on Small Screens if logged in */}
          {user ? (
            <div
              title={user.name}
              className="hidden sm:flex lg:hidden w-9 h-9 rounded-full bg-[#0B3B60] text-[#00A8C6] items-center justify-center font-bold text-xs"
            >
              {initials}
            </div>
          ) : (
            <Link
              href="/login"
              aria-label="Masuk"
              className="sm:hidden w-9 h-9 rounded-full bg-[#F8FAFC] border border-slate-200 text-[#0B3B60] flex items-center justify-center"
            >
              <User className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
