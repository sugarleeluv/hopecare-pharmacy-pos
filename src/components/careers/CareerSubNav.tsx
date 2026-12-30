"use client";

import React from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

interface CareerSubNavProps {
  activeMode: "list" | "detail";
  onOpenTalentPool: () => void;
  onOpenAlerts: () => void;
  alertCount?: number;
}

export function CareerSubNav({
  activeMode,
  onOpenTalentPool,
  onOpenAlerts,
  alertCount = 0,
}: CareerSubNavProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2">
      <div className="bg-white dark:bg-[#11192B] border border-slate-200 dark:border-white/10 rounded-xl shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto">
        <nav
          aria-label="Navigasi Karier"
          className="flex items-center gap-6 shrink-0"
        >
          <Link
            href="/karier"
            className="relative py-3.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap transition-colors"
          >
            Cari Lowongan
            {activeMode === "list" && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#0B57D0] dark:bg-blue-400 rounded-full"
              />
            )}
          </Link>

          <Link
            href="/tentang"
            className="py-3.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-[#0B57D0] dark:hover:text-blue-400 whitespace-nowrap transition-colors"
          >
            Kenali HopeCare
          </Link>

          <button
            type="button"
            onClick={onOpenTalentPool}
            className="py-3.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-[#0B57D0] dark:hover:text-blue-400 whitespace-nowrap transition-colors cursor-pointer"
          >
            Gabung Talent Pool
          </button>
        </nav>

        <button
          type="button"
          onClick={onOpenAlerts}
          className="inline-flex items-center gap-2 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-[#0B57D0] dark:hover:text-blue-400 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <span>Notifikasi Saya</span>
          {alertCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B57D0] text-white text-[10px] font-bold leading-none tabular-nums">
              {alertCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
