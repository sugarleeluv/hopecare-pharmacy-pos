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
  "rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between gap-3";
const UNIFORM_ICON_CLASS =
  "w-10 h-10 rounded-xl bg-blue-50/90 text-blue-600 border border-blue-100/80 flex items-center justify-center shrink-0";
const UNIFORM_LABEL_CLASS = "text-[11px] font-medium text-slate-500 block";
const UNIFORM_VALUE_CLASS = "text-lg font-semibold text-slate-900 tabular-nums mt-1";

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
      <div className="min-w-0">
        <span className={UNIFORM_LABEL_CLASS}>{label}</span>
        <p className={UNIFORM_VALUE_CLASS}>{value}</p>
        {subtitle ? (
          <span className={SUBTITLE_CLASSES[subtitleTone]}>{subtitle}</span>
        ) : null}
      </div>
      <div className={UNIFORM_ICON_CLASS}>{icon}</div>
    </div>
  );
}
