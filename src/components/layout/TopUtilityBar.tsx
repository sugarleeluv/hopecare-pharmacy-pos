"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  LogIn,
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin / Owner",
  pharmacist: "Apoteker SIPA",
  cashier_admin: "Kasir & Admin Cabang",
  customer: "Pasien Terdaftar",
};

export function TopUtilityBar() {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = pathname?.startsWith("/admin");
  const isStaffLogin = pathname?.startsWith("/staff/login");
  const {
    user,
    logout,
    branches,
    activeBranch,
    activeBranchId,
    setActiveBranchId,
    toggleActiveBranchOpen,
  } = useHopeCare();

  if (isStaffLogin) return null;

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

  const handleLogout = async () => {
    await logout();
    router.push(isAdmin ? "/staff/login" : "/");
  };

  return (
    <>
      <aside className="bg-[#0B2545] text-white text-xs py-2 px-4 border-b border-[#0A4D7C]/60 sticky top-0 z-40 shadow-sm print-hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Branch Selector, Operational Status, SIA */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 bg-navy-dark/80 px-2.5 py-1 rounded-lg border border-navy-light/40">
              <MapPin className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" aria-hidden="true" />
              <span className="text-slate-300 text-[11px] font-medium hidden sm:inline">
                Cabang:
              </span>
              {isBranchLocked ? (
                <span className="text-white text-xs font-semibold pr-1">
                  {activeBranch?.name}
                </span>
              ) : (
                <select
                  aria-label="Pilih Cabang HopeCare"
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                  className="bg-transparent text-white text-xs font-semibold cursor-pointer pr-1 max-w-[230px] sm:max-w-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-navy text-white">
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Dynamic Non-24h Status Pill */}
            <div className="flex items-center gap-2 flex-wrap">
              {isOpen ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse" aria-hidden="true" />
                  <span className="tabular-nums">
                    BUKA &bull; Pengiriman Instan &amp; Apoteker Aktif ({openHours})
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#FFB703]" aria-hidden="true" />
                  <span className="tabular-nums">
                    TUTUP &bull; Tetap bisa Checkout (Diproses besok pukul{" "}
                    {activeBranch?.openTime ?? "08:00"} WIB)
                  </span>
                </div>
              )}

              {/* Operational Open/Close Control: STRICTLY for Authorized Staff (Cashier Admin / Super Admin) */}
              {canToggleHours && (
                <button
                  type="button"
                  onClick={toggleActiveBranchOpen}
                  title="Ubah status buka/tutup operasional cabang"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A4D7C]/70 hover:bg-[#0A4D7C] text-[#E0F2FE] text-[11px] font-medium transition-colors duration-150 border border-[#00B4D8]/35"
                >
                  <Clock className="w-3 h-3 text-[#00B4D8]" aria-hidden="true" />
                  <span>Ubah Status Buka/Tutup</span>
                </button>
              )}
            </div>

            {activeBranch && (
              <>
                <span className="text-slate-500 hidden xl:inline-block">|</span>
                <span className="text-slate-300 text-[11px] items-center gap-1 hidden xl:inline-flex">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
                  <span className="tabular-nums">SIA: {activeBranch.siaNumber}</span>
                </span>
              </>
            )}
          </div>

          {/* Right: Segregated Auth Status (Customers never see Admin/POS controls) */}
          <div className="flex items-center gap-2">
            {isStaff ? (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-royal/40 border border-cyan/30 text-cyan-light font-bold text-[11px]">
                  {ROLE_LABELS[user.role]} &bull; {user.name}
                </span>
                {!isAdmin && (
                  <Link
                    href="/admin"
                    className="px-3 py-1 rounded-lg bg-cyan hover:bg-cyan-hover text-navy font-bold text-xs flex items-center gap-1 transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Portal Staff</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-2.5 py-1 rounded-lg bg-navy-light/60 hover:bg-rose-600/80 text-white font-semibold text-xs flex items-center gap-1 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </>
            ) : user ? (
              <>
                <span className="text-slate-200 text-[11px] font-semibold hidden sm:inline">
                  Halo, <strong className="text-cyan">{user.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-2.5 py-1 rounded-lg bg-navy-light/60 hover:bg-navy-light text-slate-200 hover:text-white font-semibold text-xs flex items-center gap-1 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="px-3 py-1 rounded-lg bg-navy-light/70 hover:bg-royal text-white font-semibold text-xs flex items-center gap-1.5 border border-cyan/25 transition"
              >
                <LogIn className="w-3.5 h-3.5 text-cyan" />
                <span>Masuk / Daftar Pasien</span>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Store Closed Banner (Customer View) */}
      {!isOpen && !isAdmin && (
        <div className="bg-[#FEF3C7] text-[#92400E] font-medium px-4 py-2 border-b border-[#FDE68A] print-hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#92400E] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                <strong>
                  Cabang {activeBranch?.shortName} Sedang Tutup Operasional ({openHours}).
                </strong>{" "}
                Anda tetap dapat berbelanja dalam{" "}
                <strong>
                  Mode Scheduled Order (Diproses Besok Pukul {activeBranch?.openTime ?? "08:00"} WIB)
                </strong>{" "}
                dan berkonsultasi via Chatbot AI 24 jam.
              </span>
            </div>
            <span className="bg-[#0B2545] text-[#FEF3C7] text-[11px] px-2.5 py-0.5 rounded-full font-bold uppercase hidden md:inline shrink-0">
              Scheduled Order Aktif
            </span>
          </div>
        </div>
      )}
    </>
  );
}
