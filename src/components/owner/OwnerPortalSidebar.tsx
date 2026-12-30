"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  LayoutGrid,
  LogOut,
  Network,
  Settings,
  X,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import { HopeCareCrossIcon } from "@/components/careers/HopeCareCrossIcon";

interface OwnerPortalSidebarProps {
  activeKey?: "overview" | "branches" | "reports" | "settings";
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection?: (key: "overview" | "branches" | "settings") => void;
}

export function OwnerPortalSidebar({
  activeKey = "overview",
  mobileOpen,
  onCloseMobile,
  onSelectSection,
}: OwnerPortalSidebarProps) {
  const router = useRouter();
  const { user, logout, showToast } = useHopeCare();

  const displayName = user?.name || "Dr. Sugar (Owner)";
  const initials = displayName
    .replace(/^(dr\.|apt\.)\s*/i, "")
    .split(/\s+/)
    .slice(0, 1)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "S";

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navItemBase =
    "w-full flex items-center gap-3 rounded-full py-2.5 px-3.5 text-sm transition-colors text-left cursor-pointer";
  const activeClass =
    "bg-blue-50/90 text-blue-600 font-medium border border-blue-100/80 shadow-none";
  const inactiveClass =
    "text-slate-600 font-normal border border-transparent hover:bg-slate-100/70 hover:text-slate-900";

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-5 bg-white border-r border-slate-200/80">
      <div>
        {/* Header Logo */}
        <div className="flex items-center justify-between gap-2 pb-7 px-1">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0B57D0] flex items-center justify-center shrink-0">
              <HopeCareCrossIcon className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-[#0F172A]">
                hopecare
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mt-0.5">
                OWNER PORTAL
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Menu Navigasi Utama */}
        <nav aria-label="Menu Owner Portal" className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection?.("overview");
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "overview" ? activeClass : inactiveClass
            }`}
          >
            <LayoutGrid
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "overview" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection?.("branches");
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "branches" ? activeClass : inactiveClass
            }`}
          >
            <Network
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "branches" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Kinerja Cabang</span>
          </button>

          <Link
            href="/admin/reports"
            onClick={onCloseMobile}
            className={`${navItemBase} ${
              activeKey === "reports" ? activeClass : inactiveClass
            }`}
          >
            <FileText
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "reports" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Laporan Keuangan</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              if (onSelectSection) {
                onSelectSection("settings");
              } else {
                showToast("Pengaturan portal akan segera tersedia.", "info");
              }
              onCloseMobile();
            }}
            className={`${navItemBase} ${
              activeKey === "settings" ? activeClass : inactiveClass
            }`}
          >
            <Settings
              strokeWidth={1.75}
              className={`w-4 h-4 shrink-0 ${
                activeKey === "settings" ? "text-blue-600" : ""
              }`}
              aria-hidden="true"
            />
            <span>Pengaturan</span>
          </button>
        </nav>
      </div>

      {/* Footer Profil User */}
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-bold text-[#0F172A] truncate">
              {displayName.includes("Owner")
                ? displayName
                : `${displayName} (Owner)`}
            </p>
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span>Online</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar dari Owner Portal"
          title="Keluar"
          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
