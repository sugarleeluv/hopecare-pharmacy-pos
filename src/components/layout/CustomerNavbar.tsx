"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  User,
  MapPin,
  ChevronDown,
  LogOut,
  Receipt,
  Menu,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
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
  { href: "/katalog", label: "Katalog" },
  { href: "/lokasi", label: "Cabang" },
  { href: "/pesanan", label: "Lacak" },
];

export function CustomerNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    logout,
    branches,
    activeBranchId,
    setActiveBranchId,
    openChat,
  } = useHopeCare();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  const isHome = pathname === "/";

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
  const loginHref =
    pathname &&
    pathname !== "/" &&
    !pathname.startsWith("/login") &&
    !pathname.startsWith("/register")
      ? `/login?callbackUrl=${encodeURIComponent(pathname)}`
      : "/login";

  const initials = customerUser
    ? customerUser.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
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
          isHome ? "fixed top-4 inset-x-0" : "sticky top-4 mt-4 mb-4"
        } z-40 px-4 sm:px-6 lg:px-8 print-hidden`}
      >
        <div className="max-w-7xl mx-auto rounded-full bg-white/95 dark:bg-[#11192B]/90 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] px-4 sm:px-5 lg:px-6 h-14 flex items-center justify-between gap-4 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.16)]">
          {/* LEFT: HopeCare Logo + Concise Navigation Links */}
          <div className="flex items-center gap-5 lg:gap-7 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 shrink-0 rounded-full pr-1"
            >
              <span className="w-8 h-8 rounded-full overflow-hidden bg-white border border-black/[0.08] flex items-center justify-center shrink-0">
                <img
                  src="/logo-hopecare.jpeg"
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
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`min-h-[40px] px-3.5 rounded-full inline-flex items-center text-xs lg:text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                      active
                        ? "bg-[var(--surface-subtle)] text-[var(--action-primary)] font-semibold"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]/70"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => openChat("pharmacist_live")}
                className="min-h-[40px] px-3.5 rounded-full inline-flex items-center text-xs lg:text-[13px] font-medium whitespace-nowrap text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]/70 transition-colors duration-150"
              >
                Konsultasi
              </button>
            </nav>
          </div>

          {/* RIGHT: Branch Selector Dropdown + Primary "Masuk" Button (or Account Menu) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Branch selector */}
            <div className="hidden sm:flex items-center gap-1.5 pl-3 pr-2 min-h-[40px] rounded-full border border-[var(--border-control)]/45 bg-[var(--surface-subtle)]/55 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-[var(--action-primary)] focus-within:outline-offset-2">
              <MapPin
                className="w-3.5 h-3.5 text-[var(--action-primary)] shrink-0"
                aria-hidden="true"
              />
              <select
                aria-label="Pilih Cabang HopeCare"
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                className="bg-transparent text-[var(--text-primary)] font-semibold text-xs focus:outline-none cursor-pointer pr-1"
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
            </div>

            {/* Primary "Masuk" button / Authenticated Customer Dropdown */}
            {customerUser ? (
              <div className="relative" ref={accountDropdownRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-expanded={accountOpen}
                  aria-label={`Menu akun ${customerUser.name}`}
                  className="flex items-center gap-2 min-h-[40px] pl-1.5 pr-3 rounded-full border border-[var(--border-control)]/45 bg-[var(--surface-subtle)]/55 hover:bg-[var(--surface-subtle)] text-[var(--text-primary)] transition-colors duration-150"
                >
                  <span className="w-7 h-7 rounded-full bg-[var(--action-primary)] text-white flex items-center justify-center font-bold text-[11px] overflow-hidden shrink-0">
                    {customerUser.avatarUrl ? (
                      <img
                        src={customerUser.avatarUrl}
                        alt={customerUser.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold max-w-[110px] truncate">
                    {customerUser.name.split(" ")[0]}
                  </span>
                  <ChevronDown
                    className={`hidden sm:block w-3.5 h-3.5 text-[var(--text-secondary)] transition-transform duration-150 ${
                      accountOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[var(--surface-card)] border border-black/[0.08] dark:border-white/[0.12] shadow-xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {customerUser.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {customerUser.email}
                      </p>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/profile"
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
                className="inline-flex items-center justify-center min-h-[40px] px-5 rounded-full bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A] hover:opacity-90 active:scale-[0.98] font-semibold text-xs whitespace-nowrap transition duration-150"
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
            </div>

            <nav aria-label="Menu mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 rounded-xl flex items-center text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  {item.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openChat("pharmacist_live");
                }}
                className="min-h-[44px] px-3 rounded-xl flex items-center text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] text-left"
              >
                Konsultasi
              </button>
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
