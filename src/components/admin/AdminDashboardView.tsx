"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Receipt,
  MessageSquareText,
  Boxes,
  Calculator,
  Users,
  Store,
  LogOut,
  Loader2,
  ShieldCheck,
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

export function AdminDashboardView() {
  const router = useRouter();
  const { user, loadingAuth, logout, activeBranch } = useHopeCare();

  const [activeTab, setActiveTab] = useState<AdminTab>("pos");
  const [webQueueCount, setWebQueueCount] = useState<number>(0);
  const [chatPendingCount, setChatPendingCount] = useState<number>(0);
  const [accountingRefreshSignal, setAccountingRefreshSignal] = useState(0);

  // Strict Segregation of Duties tab matrix per role
  const allowedTabs: AdminTab[] =
    user?.role === "pharmacist"
      ? ["chat", "stock"]
      : user?.role === "cashier_admin"
      ? ["pos", "stock", "accounting"]
      : user?.role === "super_admin"
      ? ["pos", "stock", "accounting", "staff"]
      : [];

  // Ensure activeTab always stays within allowedTabs for current role
  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    await logout();
    router.push("/staff/login");
  };

  if (loadingAuth) {
    return (
      <div className="flex-1 flex items-center justify-center bg-softblue p-10 text-xs text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-royal" />
        <span>Memverifikasi otorisasi sesi internal...</span>
      </div>
    );
  }

  if (!user || user.role === "customer") {
    return (
      <div className="flex-1 flex items-center justify-center bg-softblue p-8">
        <div className="bg-cleanwhite rounded-3xl p-8 shadow-md border border-royal/15 max-w-md text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-royal mx-auto" />
          <h2 className="text-lg font-black text-navy">Akses Portal Internal Dibatasi</h2>
          <p className="text-xs text-slate-500">
            Halaman ini hanya dapat diakses oleh Apoteker, Kasir Cabang, atau Owner
            menggunakan akun resmi perusahaan.
          </p>
          <Link
            href="/staff/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-navy text-cyan font-bold text-xs"
          >
            Masuk Portal Internal Staff
          </Link>
        </div>
      </div>
    );
  }

  const isOpen = activeBranch?.isCurrentlyOpen ?? true;
  const triggerAccountingRefresh = () => setAccountingRefreshSignal((n) => n + 1);

  return (
    <div className="flex-1 flex flex-col md:flex-row bg-softblue min-h-[calc(100vh-42px)]">
      {/* LEFT SIDEBAR: DEEP NAVY (#0B2545) */}
      <aside className="w-full md:w-64 bg-navy text-white shrink-0 p-4 flex flex-col justify-between border-r border-navy-light/40">
        <div className="space-y-6">
          {/* Sidebar Brand with Official Logo */}
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-cleanwhite flex items-center justify-center shadow-md shrink-0">
              <img
                src="/logo-hopecare.jpeg"
                alt="HopeCare"
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <div>
              <span className="text-lg font-black text-white tracking-tight block leading-none">
                hopecare
              </span>
              <span className="text-[11px] font-extrabold text-cyan tracking-wider uppercase block mt-0.5">
                Portal Internal
              </span>
            </div>
          </div>

          {/* Authenticated Staff Profile Strip */}
          <div className="p-3 bg-navy-dark/80 rounded-2xl border border-navy-light/30 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-royal text-white flex items-center justify-center font-bold text-xs shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-white block truncate">
                {user.name}
              </span>
              <span className="text-[10px] text-cyan font-bold block truncate">
                {ROLE_DISPLAY[user.role]}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                {user.branch ? user.branch.shortName : "Lintas Cabang (Pusat)"}
              </span>
            </div>
          </div>

          {/* Role-Filtered Navigation Tabs (Segregation of Duties) */}
          <nav className="space-y-1.5">
            {allowedTabs.includes("pos") && (
              <button
                type="button"
                onClick={() => setActiveTab("pos")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs transition text-left ${
                  activeTab === "pos"
                    ? "bg-royal text-white font-bold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-navy-light/40 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-4 h-4" />
                  <span>Kasir POS &amp; Antrean Web</span>
                </div>
                {webQueueCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan text-navy text-[10px] font-extrabold tabular-nums">
                    {webQueueCount}
                  </span>
                )}
              </button>
            )}

            {allowedTabs.includes("chat") && (
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs transition text-left ${
                  activeTab === "chat"
                    ? "bg-royal text-white font-bold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-navy-light/40 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <MessageSquareText className="w-4 h-4" />
                  <span>Ruang Chat &amp; Resep (Rx)</span>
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
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs transition text-left ${
                  activeTab === "stock"
                    ? "bg-royal text-white font-bold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-navy-light/40 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Boxes className="w-4 h-4" />
                  <span>
                    {user.role === "pharmacist"
                      ? "Stok Obat Cabang"
                      : "Inventori & Restock PBF"}
                  </span>
                </div>
              </button>
            )}

            {allowedTabs.includes("accounting") && (
              <button
                type="button"
                onClick={() => setActiveTab("accounting")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs transition text-left ${
                  activeTab === "accounting"
                    ? "bg-royal text-white font-bold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-navy-light/40 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-4 h-4" />
                  <span>
                    {user.role === "super_admin"
                      ? "Akuntansi Konsolidasi"
                      : "Akuntansi Cabang"}
                  </span>
                </div>
              </button>
            )}

            {allowedTabs.includes("staff") && (
              <button
                type="button"
                onClick={() => setActiveTab("staff")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs transition text-left ${
                  activeTab === "staff"
                    ? "bg-royal text-white font-bold shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-navy-light/40 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4" />
                  <span>Kelola Akun Perusahaan</span>
                </div>
              </button>
            )}
          </nav>

          {/* SoD Role Scope Notice */}
          <div className="p-3 rounded-xl bg-navy-dark/60 border border-navy-light/25 text-[10px] text-slate-300 leading-relaxed">
            <strong className="text-cyan block mb-0.5">Segregation of Duties:</strong>
            {user.role === "pharmacist" &&
              "Wewenang klinis SIPA untuk telekonsultasi & verifikasi resep Rx cabang Anda."}
            {user.role === "cashier_admin" &&
              "Wewenang kasir POS, restock PBF, & kas operasional khusus cabang penugasan Anda."}
            {user.role === "super_admin" &&
              "Wewenang audit lintas cabang, konsolidasi akuntansi, & penerbitan akun staff."}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 mt-6 border-t border-navy-light/30 space-y-2">
          <Link
            href="/"
            className="w-full py-2.5 rounded-xl bg-navy-light/60 hover:bg-navy-light text-cyan-light text-xs font-bold flex items-center justify-center gap-2 transition border border-cyan/20"
          >
            <Store className="w-4 h-4 text-cyan" />
            <span>Lihat Storefront Publik</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-200 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition border border-rose-500/30"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Sesi Staff</span>
          </button>
        </div>
      </aside>

      {/* MAIN ADMIN WORKSPACE */}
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
  );
}
