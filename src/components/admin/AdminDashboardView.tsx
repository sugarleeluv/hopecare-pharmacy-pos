"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Receipt,
  MessageSquareText,
  Boxes,
  Calculator,
  Users,
  ExternalLink,
  LogOut,
  Loader2,
  ShieldCheck,
  MapPin,
  Clock,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { PosCashierPanel } from "./PosCashierPanel";
import { PharmacistChatDesk } from "./PharmacistChatDesk";
import { InventoryRestockPanel } from "./InventoryRestockPanel";
import { AccountingReportPanel } from "./AccountingReportPanel";
import { StaffManagementPanel } from "./StaffManagementPanel";

type AdminTab = "pos" | "chat" | "stock" | "accounting" | "staff";

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}

const ROLE_DISPLAY: Record<string, string> = {
  super_admin: "Super Admin / Owner",
  pharmacist: "Apoteker SIPA",
  cashier_admin: "Kasir & Admin Toko",
};

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  pos: {
    title: "Kasir POS & Antrean Website",
    subtitle: "Penjualan walk-in, pembayaran, cetak struk, dan proses pesanan online",
  },
  chat: {
    title: "Ruang Konsultasi & Verifikasi Resep (Rx)",
    subtitle: "Balas konsultasi pasien dan validasi resep obat keras cabang",
  },
  stock: {
    title: "Inventori & Pembelian Stok (PBF)",
    subtitle: "Pantau batch, tanggal kedaluwarsa, HPP, dan restock supplier",
  },
  accounting: {
    title: "Laporan Akuntansi, Stok & Penutupan Periode",
    subtitle: "Jurnal umum, buku besar, neraca saldo, laba rugi, neraca, kartu stok, dan tutup periode",
  },
  staff: {
    title: "Kelola Akun Perusahaan",
    subtitle: "Direktori akun staf internal dan pengaturan penugasan cabang",
  },
};

export function AdminDashboardView() {
  const router = useRouter();
  const {
    user,
    loadingAuth,
    logout,
    branches,
    activeBranch,
    activeBranchId,
    setActiveBranchId,
    toggleActiveBranchOpen,
  } = useHopeCare();

  const [activeTab, setActiveTab] = useState<AdminTab>("pos");
  const [webQueueCount, setWebQueueCount] = useState<number>(0);
  const [chatPendingCount, setChatPendingCount] = useState<number>(0);
  const [accountingRefreshSignal, setAccountingRefreshSignal] = useState(0);

  const allowedTabs: AdminTab[] =
    user?.role === "pharmacist"
      ? ["chat", "stock"]
      : user?.role === "cashier_admin"
      ? ["pos", "stock", "accounting"]
      : user?.role === "super_admin"
      ? ["pos", "stock", "accounting", "staff"]
      : [];

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch initial sidebar badge counts when branch/role loads
  const refreshSidebarCounts = useCallback(async () => {
    if (!activeBranch || !user) return;
    if (user.role === "cashier_admin" || user.role === "super_admin") {
      try {
        const res = await fetch(
          `/api/transactions?branchId=${encodeURIComponent(activeBranch.id)}&channel=web_online`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const active = (data.transactions || []).filter(
            (t: { status: string }) =>
              t.status !== "completed" && t.status !== "cancelled"
          ).length;
          setWebQueueCount(active);
        }
      } catch {
        // ignore silent badge poll failure
      }
    }
    if (user.role === "pharmacist") {
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const pending = (data.consultations || []).filter(
            (c: { mode: string; prescriptionStatus: string }) =>
              c.mode === "pharmacist_live" || c.prescriptionStatus === "pending"
          ).length;
          setChatPendingCount(pending);
        }
      } catch {
        // ignore silent badge poll failure
      }
    }
  }, [activeBranch, user]);

  useEffect(() => {
    refreshSidebarCounts();
  }, [refreshSidebarCounts]);

  const handleLogout = async () => {
    await logout();
    router.push("/staff/login");
  };

  if (loadingAuth) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F4F8FB] p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B2545]" />
        <span>Memverifikasi otorisasi sesi internal...</span>
      </div>
    );
  }

  if (!user || user.role === "customer") {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F4F8FB] p-8">
        <div className="bg-white rounded-2xl p-8 border border-slate-200 max-w-md text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#0B2545] mx-auto" />
          <h2 className="text-lg font-bold text-[#0B2545]">
            Akses Portal Internal Dibatasi
          </h2>
          <p className="text-xs text-slate-500">
            Halaman ini hanya dapat diakses oleh Apoteker, Kasir Cabang, atau Owner
            menggunakan akun resmi perusahaan.
          </p>
          <Link
            href="/staff/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#0B2545] text-[#00B4D8] font-bold text-xs"
          >
            Masuk Portal Internal Staff
          </Link>
        </div>
      </div>
    );
  }

  const isSuperAdmin = user.role === "super_admin";
  const canToggleHours = user.role === "super_admin" || user.role === "cashier_admin";
  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  const triggerAccountingRefresh = () => setAccountingRefreshSignal((n) => n + 1);
  const currentMeta = TAB_TITLES[activeTab];

  return (
    <div className="flex-1 flex flex-col md:flex-row bg-[#F4F8FB] min-h-screen">
      {/* SLIM DEEP NAVY SIDEBAR (#0B2545) */}
      <aside className="w-full md:w-64 bg-[#0B2545] text-white shrink-0 p-4 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#133B6B]">
        <div className="space-y-5">
          {/* Sidebar Brand */}
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white flex items-center justify-center shrink-0">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <div>
              <span className="text-base font-extrabold text-white tracking-tight block leading-none">
                hopecare
              </span>
              <span className="text-[10px] font-bold text-[#00B4D8] tracking-wider uppercase block mt-0.5">
                Portal Internal
              </span>
            </div>
          </div>

          {/* Authenticated Staff Profile */}
          <div className="p-3 bg-[#07182C] rounded-xl border border-[#133B6B] flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0077B6] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-white block truncate">
                {user.name}
              </span>
              <span className="text-[10px] text-[#00B4D8] font-semibold block truncate">
                {ROLE_DISPLAY[user.role]}
              </span>
              <span className="text-[10px] text-slate-300 block truncate mt-0.5">
                {user.branch ? user.branch.shortName : "Lintas Cabang (Pusat)"}
              </span>
            </div>
          </div>

          {/* Role-Filtered Navigation Tabs */}
          <nav className="space-y-1">
            {allowedTabs.includes("pos") && (
              <button
                type="button"
                onClick={() => setActiveTab("pos")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                  activeTab === "pos"
                    ? "bg-[#0077B6] text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-[#133B6B]/60 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span>Kasir POS &amp; Antrean</span>
                </div>
                {webQueueCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#00B4D8] text-[#0B2545] text-[10px] font-extrabold tabular-nums">
                    {webQueueCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("chat") && (
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                  activeTab === "chat"
                    ? "bg-[#0077B6] text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-[#133B6B]/60 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>Chat &amp; Verifikasi Rx</span>
                </div>
                {chatPendingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums">
                    {chatPendingCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("stock") && (
              <button
                type="button"
                onClick={() => setActiveTab("stock")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                  activeTab === "stock"
                    ? "bg-[#0077B6] text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-[#133B6B]/60 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Boxes className="w-4 h-4 shrink-0" />
                  <span>
                    {user.role === "pharmacist"
                      ? "Stok Obat Cabang"
                      : "Inventori & Restock"}
                  </span>
                </div>
              </button>
            )}

            {allowedTabs.includes("accounting") && (
              <button
                type="button"
                onClick={() => setActiveTab("accounting")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                  activeTab === "accounting"
                    ? "bg-[#0077B6] text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-[#133B6B]/60 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>
                    {isSuperAdmin ? "Akuntansi Konsolidasi" : "Akuntansi Cabang"}
                  </span>
                </div>
              </button>
            )}

            {allowedTabs.includes("staff") && (
              <button
                type="button"
                onClick={() => setActiveTab("staff")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left ${
                  activeTab === "staff"
                    ? "bg-[#0077B6] text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-[#133B6B]/60 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Kelola Akun Staf</span>
                </div>
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 mt-6 border-t border-[#133B6B] space-y-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="w-full py-2 px-3 rounded-xl bg-[#133B6B]/60 hover:bg-[#133B6B] text-sky-100 text-xs font-medium flex items-center justify-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#00B4D8]" />
            <span>Buka Storefront (Tab Baru)</span>
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-600 text-rose-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-rose-500/25"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi Staff</span>
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: CLEAN WHITE TOP HEADER + MODULE CONTENT */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean White Operational Workspace Header */}
        <header className="bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 sticky top-0 z-30">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#0B2545] leading-tight">
                {currentMeta.title}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{currentMeta.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {/* Branch Selector (Super Admin) or Fixed Branch Badge */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-[#0B2545]">
                <MapPin className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                {isSuperAdmin ? (
                  <select
                    aria-label="Pilih Cabang Operasional"
                    value={activeBranchId}
                    onChange={(e) => setActiveBranchId(e.target.value)}
                    className="bg-transparent font-semibold text-xs text-[#0B2545] focus:outline-none cursor-pointer pr-1"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-semibold">
                    {activeBranch?.shortName ?? "Cabang"}
                  </span>
                )}
              </div>

              {/* Open/Closed Operational Status */}
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border tabular-nums ${
                  isOpen
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  }`}
                />
                <span>{isOpen ? `Buka (${openHours})` : `Tutup (${openHours})`}</span>
              </span>

              {canToggleHours && (
                <button
                  type="button"
                  onClick={toggleActiveBranchOpen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B2545] hover:bg-[#133B6B] text-white font-semibold text-xs transition"
                >
                  <Clock className="w-3.5 h-3.5 text-[#00B4D8]" />
                  <span>{isOpen ? "Set Tutup" : "Set Buka"}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* MAIN MODULE WORKSPACE */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {activeTab === "pos" && allowedTabs.includes("pos") && (
              <PosCashierPanel
                onDataChanged={triggerAccountingRefresh}
                onWebQueueCountChange={setWebQueueCount}
              />
            )}
            {activeTab === "chat" && allowedTabs.includes("chat") && (
              <PharmacistChatDesk onPendingCountChange={setChatPendingCount} />
            )}
            {activeTab === "stock" && allowedTabs.includes("stock") && (
              <InventoryRestockPanel onDataChanged={triggerAccountingRefresh} />
            )}
            {activeTab === "accounting" && allowedTabs.includes("accounting") && (
              <AccountingReportPanel refreshSignal={accountingRefreshSignal} />
            )}
            {activeTab === "staff" && allowedTabs.includes("staff") && (
              <StaffManagementPanel />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
