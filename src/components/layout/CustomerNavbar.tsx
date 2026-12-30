"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  User,
  MapPin,
  ChevronDown,
  LogOut,
  Receipt,
  Menu,
  X,
  ShoppingCart,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { StorefrontNavbarInstallButton } from "@/components/pwa/StorefrontInstallBanner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const NAV_LINKS = [
  { href: "/katalog", label: "Katalog", matchPaths: ["/katalog"] },
  { href: "/lokasi", label: "Cabang", matchPaths: ["/lokasi", "/cabang"] },
];

export function CustomerNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    logout,
    branches,
    loadingBranches,
    refreshBranches,
    activeBranchId,
    setActiveBranchId,
    cartCount,
    setIsCartOpen,
    openChat,
  } = useHopeCare();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const effectivePath = pendingHref ?? pathname ?? "";

  const isOverlayNav =
    pathname === "/" ||
    pathname === "/tentang" ||
    pathname === "/faq" ||
    pathname === "/kebijakan-privasi" ||
    pathname === "/syarat-ketentuan";
  const isCareersActive =
    effectivePath === "/karier" || effectivePath.startsWith("/karier/");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const customerUser = user?.role === "customer" ? user : null;
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [customerUser?.avatarUrl]);
  const loginHref =
    pathname &&
    pathname !== "/" &&
    !pathname.startsWith("/login") &&
    !pathname.startsWith("/register")
      ? `/login?callbackUrl=${encodeURIComponent(pathname)}`
      : "/login";

  const displayName = customerUser
    ? (customerUser.name || customerUser.email || "Akun").trim()
    : "";
  const initials = customerUser
    ? displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase() || "AK"
    : null;

  const handleLogout = async () => {
    setAccountOpen(false);
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
    await logout();
    router.push("/");
  };

  return (
    <>
      <header
        className={`${
          isOverlayNav ? "fixed top-4 inset-x-0" : "sticky top-4 mt-4 mb-4"
        } z-40 px-4 sm:px-6 lg:px-8 print-hidden`}
      >
        <div className="max-w-7xl mx-auto rounded-full bg-white/95 dark:bg-[#11192B]/90 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] px-4 sm:px-5 lg:px-6 h-14 flex items-center justify-between gap-4 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.16)]">
          {/* LEFT: HopeCare Logo + Concise Navigation Links */}
          <div className="flex items-center gap-5 lg:gap-7 min-w-0">
            <Link
              href="/"
              prefetch={true}
              className="flex items-center gap-2.5 shrink-0 rounded-full pr-1"
            >
              <span className="w-8 h-8 rounded-full overflow-hidden bg-white border border-black/[0.08] flex items-center justify-center shrink-0">
                <img
                  src="/logo-hopecare.webp"
                  alt="HopeCare Apotek"
                  className="w-full h-full object-cover scale-125"
                />
              </span>
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                hopecare
              </span>
            </Link>

            <nav
              aria-label="Navigasi utama"
              className="hidden md:flex items-center gap-1 lg:gap-2"
            >
              {NAV_LINKS.map((item) => {
                const active = item.matchPaths.includes(effectivePath);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setPendingHref(item.href)}
                    className={`relative h-14 px-3.5 inline-flex items-center text-xs lg:text-[13px] whitespace-nowrap transition-colors duration-150 ${
                      active
                        ? "text-[#0B57D0] dark:text-blue-400 font-semibold"
                        : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-full bg-[#0B57D0] dark:bg-blue-400"
                      />
                    )}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => openChat("pharmacist_live")}
                className={`relative h-14 px-3.5 inline-flex items-center text-xs lg:text-[13px] whitespace-nowrap transition-colors duration-150 ${
                  effectivePath === "/konsultasi"
                    ? "text-[#0B57D0] dark:text-blue-400 font-semibold"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Konsultasi
                {effectivePath === "/konsultasi" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-full bg-[#0B57D0] dark:bg-blue-400"
                  />
                )}
              </button>
              <Link
                href="/tentang"
                prefetch={true}
                onClick={() => setPendingHref("/tentang")}
                className={`relative h-14 px-3.5 inline-flex items-center text-xs lg:text-[13px] whitespace-nowrap transition-colors duration-150 ${
                  effectivePath === "/tentang"
                    ? "text-[#0B57D0] dark:text-blue-400 font-semibold"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Tentang
                {effectivePath === "/tentang" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-full bg-[#0B57D0] dark:bg-blue-400"
                  />
                )}
              </Link>
              <Link
                href="/karier"
                prefetch={true}
                onClick={() => setPendingHref("/karier")}
                className={`relative h-14 px-3.5 inline-flex items-center text-xs lg:text-[13px] whitespace-nowrap transition-colors duration-150 ${
                  isCareersActive
                    ? "text-[#0B57D0] dark:text-blue-400 font-semibold"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Karier
                {isCareersActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-full bg-[#0B57D0] dark:bg-blue-400"
                  />
                )}
              </Link>
            </nav>
          </div>

          {/* RIGHT: Branch Selector + Cart Button + Profile / "Masuk" */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Branch selector */}
            {branches.length === 0 ? (
              <button
                type="button"
                onClick={() => void refreshBranches()}
                className="hidden sm:flex items-center gap-1.5 px-3 h-9 rounded-full border border-slate-200/80 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/40 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
              >
                <MapPin
                  className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{loadingBranches ? "Memuat..." : "Muat Cabang"}</span>
                <ChevronDown
                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </button>
            ) : (
              <div className="relative hidden sm:flex items-center h-9 rounded-full border border-slate-200/80 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/40 text-xs focus-within:border-[#0B57D0] transition-colors">
                <MapPin
                  className="pointer-events-none absolute left-3 w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label="Pilih Cabang HopeCare"
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                  className="appearance-none bg-transparent text-slate-800 dark:text-slate-100 font-semibold text-xs !outline-none cursor-pointer h-full pl-8 pr-7"
                >
                  {branches.map((b) => (
                    <option
                      key={b.id}
                      value={b.id}
                      className="bg-white text-[#0F172A] dark:bg-[#11192B] dark:text-[#F1F5F9]"
                    >
                      {b.shortName}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </div>
            )}

            {/* Desktop subtle Install App button */}
            <StorefrontNavbarInstallButton />

            {/* Cart Pill Button */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Keranjang (${cartCount} item)`}
              className="relative inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-slate-200/80 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/40 hover:bg-blue-50/50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <ShoppingCart
                className="w-4 h-4 text-slate-600 dark:text-slate-300"
                aria-hidden="true"
              />
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 24 }}
                  className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B57D0] text-white text-[10px] font-bold leading-none tabular-nums"
                >
                  {cartCount}
                </motion.span>
              )}
            </button>

            {/* Primary "Masuk" button / Authenticated Customer Dropdown */}
            {customerUser ? (
              <div className="relative" ref={accountDropdownRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-expanded={accountOpen}
                  aria-label={`Menu akun ${customerUser.name}`}
                  className="flex items-center gap-2 h-9 pl-1 pr-3 rounded-full border border-slate-200/80 dark:border-white/15 bg-white dark:bg-[#11192B] hover:border-[#0B57D0]/40 hover:bg-blue-50/50 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 transition-colors duration-150"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0B57D0] text-white flex items-center justify-center font-bold text-[10px] overflow-hidden shrink-0">
                    {customerUser.avatarUrl && !avatarError ? (
                      <img
                        src={customerUser.avatarUrl}
                        alt={customerUser.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold max-w-[110px] truncate">
                    {displayName.split(/\s+/)[0] || "Akun"}
                  </span>
                  <ChevronDown
                    className={`hidden sm:block w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                      accountOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[var(--surface-card)] border border-black/[0.08] dark:border-white/[0.12] shadow-xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full bg-[#0B57D0] text-white flex items-center justify-center font-bold text-[11px] overflow-hidden shrink-0">
                        {customerUser.avatarUrl && !avatarError ? (
                          <img
                            src={customerUser.avatarUrl}
                            alt={customerUser.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarError(true)}
                          />
                        ) : (
                          initials
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {customerUser.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">
                          {customerUser.email}
                        </p>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/profile"
                        prefetch={true}
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <User
                          className="w-4 h-4 text-[var(--action-primary)]"
                          aria-hidden="true"
                        />
                        <span>Profil &amp; Biodata Diri</span>
                      </Link>
                      <Link
                        href="/profile?tab=transactions"
                        prefetch={true}
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <Receipt
                          className="w-4 h-4 text-[var(--action-primary)]"
                          aria-hidden="true"
                        />
                        <span>Daftar Transaksi</span>
                      </Link>
                    </div>

                    <div className="border-t border-black/[0.06] dark:border-white/[0.08] pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          setLogoutConfirmOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Keluar (Logout)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href={loginHref}
                className="inline-flex items-center justify-center h-9 px-5 rounded-full bg-[#0B57D0] hover:bg-[#0947AD] active:scale-[0.98] text-white font-semibold text-xs whitespace-nowrap transition duration-150"
              >
                Masuk
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu navigasi"}
              className="md:hidden min-h-[40px] min-w-[40px] rounded-full border border-[var(--border-control)]/45 bg-[var(--surface-subtle)]/55 text-[var(--text-primary)] inline-flex items-center justify-center"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden max-w-7xl mx-auto mt-2 rounded-2xl bg-[var(--surface-card)] border border-black/[0.08] dark:border-white/[0.12] shadow-xl p-4 space-y-3">
            <div className="flex items-center gap-2 px-3 min-h-[44px] rounded-xl border border-[var(--border-control)]/50 bg-[var(--surface-subtle)]/60 text-xs">
              <MapPin
                className="w-4 h-4 text-[var(--action-primary)] shrink-0"
                aria-hidden="true"
              />
              <select
                aria-label="Pilih Cabang HopeCare"
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                className="w-full bg-transparent text-[var(--text-primary)] font-semibold focus:outline-none"
              >
                {branches.length === 0 ? (
                  <option
                    value=""
                    className="bg-white text-[#0F172A] dark:bg-[#11192B] dark:text-[#F1F5F9]"
                  >
                    {loadingBranches
                      ? "Memuat cabang..."
                      : "Cabang belum tersedia"}
                  </option>
                ) : (
                  branches.map((b) => (
                    <option
                      key={b.id}
                      value={b.id}
                      className="bg-white text-[#0F172A] dark:bg-[#11192B] dark:text-[#F1F5F9]"
                    >
                      {b.shortName}
                    </option>
                  ))
                )}
              </select>
            </div>

            <nav aria-label="Menu mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active = item.matchPaths.includes(pathname || "");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`min-h-[44px] px-3 rounded-xl flex items-center text-sm hover:bg-[var(--surface-subtle)] ${
                      active
                        ? "font-semibold text-[#0B57D0] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-500/10"
                        : "font-medium text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openChat("pharmacist_live");
                }}
                className={`min-h-[44px] px-3 rounded-xl flex items-center text-sm hover:bg-[var(--surface-subtle)] text-left ${
                  pathname === "/konsultasi"
                    ? "font-semibold text-[#0B57D0] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-500/10"
                    : "font-medium text-[var(--text-primary)]"
                }`}
              >
                Konsultasi
              </button>
              <Link
                href="/tentang"
                onClick={() => setMobileMenuOpen(false)}
                className={`min-h-[44px] px-3 rounded-xl flex items-center text-sm hover:bg-[var(--surface-subtle)] ${
                  pathname === "/tentang"
                    ? "font-semibold text-[#0B57D0] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-500/10"
                    : "font-medium text-[var(--text-primary)]"
                }`}
              >
                Tentang
              </Link>
              <Link
                href="/karier"
                onClick={() => setMobileMenuOpen(false)}
                className={`min-h-[44px] px-3 rounded-xl flex items-center text-sm hover:bg-[var(--surface-subtle)] ${
                  isCareersActive
                    ? "font-semibold text-[#0B57D0] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-500/10"
                    : "font-medium text-[var(--text-primary)]"
                }`}
              >
                Karier
              </Link>
            </nav>

            {!customerUser && (
              <Link
                href={loginHref}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] px-4 rounded-full bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A] font-semibold text-sm flex items-center justify-center"
              >
                Masuk
              </Link>
            )}
          </div>
        )}
      </header>

      {/* Logout Confirmation Dialog */}
      <AlertDialog open={logoutConfirmOpen} onOpenChange={setLogoutConfirmOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Keluar dari Akun HopeCare?</AlertDialogTitle>
            <AlertDialogDescription>
              Sesi Anda akan diakhiri di perangkat ini. Anda dapat masuk kembali
              kapan saja menggunakan Email atau Google.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleLogout}>
              Ya, Keluar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
