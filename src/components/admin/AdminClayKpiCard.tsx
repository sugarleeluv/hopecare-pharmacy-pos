"use client";

import React from "react";

export type AdminClayKpiVariant = "ice" | "royal" | "navy";
export type AdminClayKpiSubtitleTone = "default" | "danger" | "success";

interface AdminClayKpiCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  subtitleTone?: AdminClayKpiSubtitleTone;
  icon: React.ReactNode;
  variant?: AdminClayKpiVariant;
  className?: string;
}

const UNIFORM_CARD_CLASS =
  "min-w-0 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4";
const UNIFORM_ICON_CLASS =
  "w-7 h-7 rounded-lg bg-blue-50/90 text-blue-600 flex items-center justify-center shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5";
const UNIFORM_LABEL_CLASS = "min-w-0 text-[11px] leading-snug font-medium text-slate-500";
// Ukuran angka mengikuti lebar kartu (cqi) supaya nominal panjang tidak keluar dari kotak
const UNIFORM_VALUE_CLASS =
  "mt-2 text-[length:clamp(0.8125rem,9.5cqi,1.125rem)] leading-tight font-semibold text-slate-900 tabular-nums [overflow-wrap:anywhere]";

const SUBTITLE_CLASSES: Record<AdminClayKpiSubtitleTone, string> = {
  default: "text-[11px] text-slate-400 mt-0.5 block",
  danger: "text-[11px] text-rose-600 font-medium mt-0.5 block",
  success: "text-[11px] text-emerald-600 font-medium mt-0.5 block",
};

export function AdminClayKpiCard({
  label,
  value,
  subtitle,
  subtitleTone = "default",
  icon,
  className = "",
}: AdminClayKpiCardProps) {
  return (
    <div className={`${UNIFORM_CARD_CLASS} ${className}`.trim()}>
      <div className="[container-type:inline-size]">
        <div className="flex items-center justify-between gap-2 min-h-7">
          <span className={UNIFORM_LABEL_CLASS}>{label}</span>
          <span className={UNIFORM_ICON_CLASS} aria-hidden="true">
            {icon}
          </span>
        </div>
        <p className={UNIFORM_VALUE_CLASS}>{value}</p>
        {subtitle ? (
          <span className={SUBTITLE_CLASSES[subtitleTone]}>{subtitle}</span>
        ) : null}
      </div>
    </div>
  );
}
