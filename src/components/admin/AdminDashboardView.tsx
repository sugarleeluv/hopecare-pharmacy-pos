"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Receipt,
  MessageSquareText,
  FileCheck2,
  Boxes,
  BookOpen,
  Calculator,
  Users,
  ExternalLink,
  LogOut,
  Loader2,
  ShieldCheck,
  MapPin,
  Clock,
  History,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { canAccessReports } from "@/lib/session-token";
import type { AuthUserDTO } from "@/types/hopecare";
import { PosCashierPanel } from "./PosCashierPanel";
import { PharmacistChatDesk } from "./PharmacistChatDesk";
import { InventoryRestockPanel } from "./InventoryRestockPanel";
import { AccountingWorkspacePanel } from "./AccountingWorkspacePanel";
import { FinancialReportsSakEmkmPanel } from "./FinancialReportsSakEmkmPanel";
import { TransactionHistoryReportPanel } from "./TransactionHistoryReportPanel";
import { StaffManagementPanel } from "./StaffManagementPanel";

type AdminTab =
  | "pos"
  | "consultation"
  | "prescriptions"
  | "stock"
  | "accounting"
  | "reports"
  | "transaction-history"
  | "staff";

function isPrescriptionConsultation(c: {
  rxCode?: string | null;
  prescriptionImageUrl?: string | null;
  prescriptionStatus?: string | null;
}): boolean {
  const status = (c.prescriptionStatus || "").toUpperCase();
  return Boolean(
    c.rxCode ||
      c.prescriptionImageUrl ||
      (status && status !== "NONE")
  );
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(apt\.|dr\.)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  return ((parts[0]?.[0] || "H") + (parts[1]?.[0] || "C")).toUpperCase();
}

const ROLE_DISPLAY: Record<string, string> = {
  super_admin: "Super Admin / Owner",
  accounting_staff: "Staf Akuntansi Pusat",
  pharmacist: "Apoteker SIPA",
  cashier_admin: "Kasir & Admin Toko",
};

const TAB_TITLES: Record<AdminTab, string> = {
  pos: "Kasir POS",
  consultation: "Konsultasi",
  prescriptions: "Persetujuan Resep",
  stock: "Inventori",
  accounting: "Akuntansi",
  reports: "Laporan Keuangan",
  "transaction-history": "Histori Transaksi",
  staff: "Tim & Staf",
};

interface AdminDashboardViewProps {
  initialTab?: AdminTab;
  initialUser?: AuthUserDTO | null;
}

export function AdminDashboardView({
  initialTab = "pos",
  initialUser = null,
}: AdminDashboardViewProps) {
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
    refreshBranches,
    showToast,
  } = useHopeCare();

  const effectiveUser = user ?? (loadingAuth ? initialUser : null);

  const allowedTabs: AdminTab[] =
    effectiveUser?.role === "pharmacist"
      ? ["consultation", "prescriptions", "stock"]
      : effectiveUser?.role === "cashier_admin"
      ? ["pos", "stock"]
      : effectiveUser?.role === "accounting_staff"
      ? ["accounting", "reports", "transaction-history"]
      : effectiveUser?.role === "super_admin"
      ? [
          "pos",
          "consultation",
          "prescriptions",
          "stock",
          "accounting",
          "reports",
          "transaction-history",
          "staff",
        ]
      : [];

  const resolvedDefaultTab =
    allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0] ?? "pos";

  const [activeTab, setActiveTab] = useState<AdminTab>(resolvedDefaultTab);
  const [webQueueCount, setWebQueueCount] = useState<number>(0);
  const [consultationCount, setConsultationCount] = useState<number>(0);
  const [prescriptionCount, setPrescriptionCount] = useState<number>(0);
  const [accountingRefreshSignal, setAccountingRefreshSignal] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(
        allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0]
      );
    }
  }, [effectiveUser?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch initial sidebar badge counts when branch/role loads
  const refreshSidebarCounts = useCallback(async () => {
    if (!activeBranch || !effectiveUser) return;
    if (
      effectiveUser.role === "cashier_admin" ||
      effectiveUser.role === "super_admin"
    ) {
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
    if (
      effectiveUser.role === "pharmacist" ||
      effectiveUser.role === "super_admin"
    ) {
      try {
        const res = await fetch(
          `/api/consultations?branchId=${encodeURIComponent(activeBranch.id)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          const all: Array<{
            rxCode?: string | null;
            prescriptionImageUrl?: string | null;
            prescriptionStatus?: string | null;
          }> = data.consultations || [];
          const rxCount = all.filter(isPrescriptionConsultation).length;
          const consultCount = all.length - rxCount;
          setConsultationCount(consultCount);
          setPrescriptionCount(rxCount);
        }
      } catch {
        // ignore silent badge poll failure
      }
    }
  }, [activeBranch, effectiveUser]);

  useEffect(() => {
    refreshSidebarCounts();
  }, [refreshSidebarCounts]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    router.replace("/staff/login");
    router.refresh();
  };

  if (loggingOut) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
        <span>Mengakhiri sesi portal internal...</span>
      </div>
    );
  }

  if (loadingAuth && !effectiveUser) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B57D0]" />
        <span>Memverifikasi otorisasi sesi internal...</span>
      </div>
    );
  }

  if (!effectiveUser || effectiveUser.role === "customer") {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] p-8">
        <div className="bg-white rounded-2xl p-8 border border-slate-200/80 shadow-sm max-w-md text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF2FF] text-[#0B57D0] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Akses Portal Internal Dibatasi
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Halaman ini hanya dapat diakses oleh Apoteker, Kasir Cabang, atau Owner
            menggunakan akun resmi perusahaan.
          </p>
          <Link
            href="/staff/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-xs transition-colors"
          >
            Masuk Portal Internal Staff
          </Link>
        </div>
      </div>
    );
  }

  const isSuperAdmin = effectiveUser.role === "super_admin";
  const canSwitchBranch =
    effectiveUser.role === "super_admin" ||
    effectiveUser.role === "accounting_staff";
  const hasReportAccess = canAccessReports(effectiveUser.role);
  const canToggleHours =
    effectiveUser.role === "super_admin" ||
    effectiveUser.role === "cashier_admin";
  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const openHours = activeBranch
    ? `${activeBranch.openTime} - ${activeBranch.closeTime} WIB`
    : "08:00 - 21:00 WIB";

  const triggerAccountingRefresh = () => setAccountingRefreshSignal((n) => n + 1);
  const currentTitle = TAB_TITLES[activeTab];

  return (
    <div className="flex-1 flex flex-col md:flex-row bg-[#F8FAFC] min-h-screen">
      {/* CLEAN WHITE HOPECARE SIDEBAR */}
      <aside className="w-full md:w-64 bg-white text-slate-800 shrink-0 p-4 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-200/80">
        <div className="space-y-5">
          {/* Sidebar Brand */}
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white border border-slate-200/80 flex items-center justify-center shrink-0">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <div>
              <span className="text-base font-extrabold text-slate-900 tracking-tight block leading-none">
                hopecare
              </span>
              <span className="text-[10px] font-semibold text-[#0B57D0] tracking-wider uppercase block mt-0.5">
                Portal Internal
              </span>
            </div>
          </div>

          {/* Authenticated Staff Profile */}
          <div className="p-3 bg-[#F8FAFC] rounded-xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B57D0] text-white flex items-center justify-center font-bold text-xs shrink-0">
                {getInitials(effectiveUser.name)}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {effectiveUser.name}
                </span>
                <span className="text-[10px] text-[#0B57D0] font-semibold block truncate">
                  {ROLE_DISPLAY[effectiveUser.role]}
                </span>
                <span className="text-[10px] text-slate-500 block truncate mt-0.5">
                  {effectiveUser.branch
                    ? effectiveUser.branch.shortName
                    : "Lintas Cabang (Pusat)"}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200/70">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full py-1.5 px-2.5 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition border border-slate-200 hover:border-rose-200 disabled:opacity-50 cursor-pointer"
              >
                {loggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>Logout</span>
              </button>
            </div>
          </div>

          {/* Role-Filtered Navigation Tabs */}
          <nav className="space-y-1">
            {allowedTabs.includes("pos") && (
              <button
                type="button"
                onClick={() => setActiveTab("pos")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "pos"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span>Kasir POS</span>
                </div>
                {webQueueCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      activeTab === "pos"
                        ? "bg-white/20 text-white"
                        : "bg-[#0B57D0]/10 text-[#0B57D0]"
                    }`}
                  >
                    {webQueueCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("consultation") && (
              <button
                type="button"
                onClick={() => setActiveTab("consultation")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "consultation"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>Konsultasi</span>
                </div>
                {consultationCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      activeTab === "consultation"
                        ? "bg-white/20 text-white"
                        : "bg-[#0B57D0]/10 text-[#0B57D0]"
                    }`}
                  >
                    {consultationCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("prescriptions") && (
              <button
                type="button"
                onClick={() => setActiveTab("prescriptions")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "prescriptions"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <span>Persetujuan Resep</span>
                </div>
                {prescriptionCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      activeTab === "prescriptions"
                        ? "bg-white/20 text-white"
                        : "bg-[#0B57D0]/10 text-[#0B57D0]"
                    }`}
                  >
                    {prescriptionCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("stock") && (
              <button
                type="button"
                onClick={() => setActiveTab("stock")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "stock"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Boxes className="w-4 h-4 shrink-0" />
                  <span>Inventori</span>
                </div>
              </button>
            )}

            {hasReportAccess && allowedTabs.includes("accounting") && (
              <button
                type="button"
                onClick={() => setActiveTab("accounting")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "accounting"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Akuntansi</span>
                </div>
              </button>
            )}

            {hasReportAccess && allowedTabs.includes("reports") && (
              <button
                type="button"
                onClick={() => setActiveTab("reports")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "reports"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>Laporan Keuangan</span>
                </div>
              </button>
            )}

            {hasReportAccess && allowedTabs.includes("transaction-history") && (
              <button
                type="button"
                onClick={() => setActiveTab("transaction-history")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "transaction-history"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <History className="w-4 h-4 shrink-0" />
                  <span>Histori Transaksi</span>
                </div>
              </button>
            )}

            {allowedTabs.includes("staff") && (
              <button
                type="button"
                onClick={() => setActiveTab("staff")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition text-left cursor-pointer ${
                  activeTab === "staff"
                    ? "bg-[#0B57D0] text-white font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Tim &amp; Staf</span>
                </div>
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 mt-6 border-t border-slate-200/80 space-y-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="w-full py-2 px-3 rounded-xl bg-[#F8FAFC] hover:bg-[#EBF2FF] text-slate-700 hover:text-[#0B57D0] border border-slate-200/80 text-xs font-medium flex items-center justify-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#0B57D0]" />
            <span>Lihat Storefront</span>
          </a>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: CLEAN WHITE TOP HEADER + MODULE CONTENT */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean White Operational Workspace Header */}
        <header className="bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 sticky top-0 z-30">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                {currentTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Branch Selector (Super Admin / Accounting Staff) or Fixed Branch Badge */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-[#0B57D0] shrink-0" />
                {canSwitchBranch ? (
                  <select
                    aria-label="Pilih Cabang Operasional"
                    value={activeBranchId}
                    onChange={(e) => setActiveBranchId(e.target.value)}
                    className="bg-transparent font-semibold text-xs text-slate-800 focus:outline-none cursor-pointer pr-1"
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

              {canToggleHours && (
                <button
                  type="button"
                  onClick={toggleActiveBranchOpen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white font-semibold text-xs transition cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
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
            {(activeTab === "consultation" || activeTab === "prescriptions") &&
              allowedTabs.includes(activeTab) && (
                <PharmacistChatDesk
                  mode={activeTab}
                  onCountsChange={({ consultation, prescription }) => {
                    setConsultationCount(consultation);
                    setPrescriptionCount(prescription);
                  }}
                />
              )}
            {activeTab === "stock" && allowedTabs.includes("stock") && (
              <InventoryRestockPanel onDataChanged={triggerAccountingRefresh} />
            )}
            {activeTab === "accounting" && allowedTabs.includes("accounting") && (
              <AccountingWorkspacePanel onDataChanged={triggerAccountingRefresh} />
            )}
            {activeTab === "reports" && allowedTabs.includes("reports") && (
              <FinancialReportsSakEmkmPanel refreshSignal={accountingRefreshSignal} />
            )}
            {activeTab === "transaction-history" &&
              allowedTabs.includes("transaction-history") && (
                <TransactionHistoryReportPanel refreshSignal={accountingRefreshSignal} />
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
