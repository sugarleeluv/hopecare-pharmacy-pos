"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  ArrowUpRight,
  MessageCircle,
  Check,
} from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";
import type { BranchDTO } from "@/types/hopecare";
import {
  OFFICIAL_BRANCH_BY_CODE,
  buildGoogleMapsEmbedUrl,
  formatWhatsappWaMe,
} from "@/lib/branches-config";

interface BranchLocationCardProps {
  branch: BranchDTO;
  showMap?: boolean;
}

export function BranchLocationCard({
  branch,
  showMap = true,
}: BranchLocationCardProps) {
  const router = useRouter();
  const { activeBranchId, setActiveBranchId } = useHopeCare();

  const isActive = branch.id === activeBranchId;
  const fallback =
    OFFICIAL_BRANCH_BY_CODE[branch.code as "SMG" | "BYM" | "YK"] ?? null;
  const displayName = `HopeCare ${branch.shortName || fallback?.shortName || ""}`.trim();
  const address = branch.address || fallback?.address || "";
  const whatsapp = branch.whatsapp || branch.phone || fallback?.whatsapp || "";
  const waMe = formatWhatsappWaMe(whatsapp);
  const mapsUrl = branch.mapsUrl || fallback?.mapsUrl || "";
  const rawHours =
    branch.operationalHours ||
    `${branch.openTime || "08:00"} - ${branch.closeTime || "21:00"} WIB`;
  const formattedHours = rawHours.replace(/:/g, ".");
  const embedUrl =
    branch.mapsEmbedUrl && branch.mapsEmbedUrl.includes("output=embed")
      ? branch.mapsEmbedUrl
      : buildGoogleMapsEmbedUrl(address);

  const handleShopBranch = () => {
    setActiveBranchId(branch.id);
    router.push("/katalog");
  };

  return (
    <article
      className={`rounded-2xl bg-white dark:bg-[#11192B] border p-4 flex flex-col transition-all ${
        isActive
          ? "border-[#0B57D0] ring-1 ring-[#0B57D0]/20 shadow-[0_8px_28px_rgba(11,87,208,0.08)]"
          : "border-slate-200/80 dark:border-white/10 shadow-[0_4px_20px_rgba(15,23,42,0.04)]"
      }`}
    >
      {/* Map Area at Top */}
      {showMap && (
        <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
          <iframe
            title={`Peta lokasi ${displayName}`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full border-0"
          />
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute top-2.5 right-2.5 rounded-lg bg-white/95 dark:bg-[#11192B]/95 backdrop-blur-xs px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-white/15 hover:text-[#0B57D0] dark:hover:text-blue-400 transition-colors flex items-center gap-1"
            >
              <span>Buka Maps</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Header Kartu */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug truncate">
          {displayName}
        </h2>

        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium flex items-center gap-1.5 shrink-0 ${
            branch.isCurrentlyOpen
              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              branch.isCurrentlyOpen ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span>{branch.isCurrentlyOpen ? "Buka" : "Tutup"}</span>
        </span>
      </div>

      {/* Detail Alamat & Jam Buka */}
      <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400 flex-1">
        <div className="flex items-start gap-2">
          <MapPin
            className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed line-clamp-2">{address}</p>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">{formattedHours}</span>
        </div>
      </div>

      {/* Baris Tombol Aksi */}
      <div className="mt-5 pt-1 grid grid-cols-2 gap-2.5">
        {isActive ? (
          <div className="rounded-xl bg-[#EBF2FF] dark:bg-[#0B57D0]/20 text-[#0B57D0] dark:text-blue-300 border border-[#0B57D0]/20 text-xs font-semibold py-2.5 px-3 flex items-center justify-center gap-1.5 cursor-default">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cabang Aktif</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleShopBranch}
            className="rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold py-2.5 px-3 transition-colors"
          >
            Belanja di Cabang Ini
          </button>
        )}

        <a
          href={waMe ? `https://wa.me/${waMe}` : "#"}
          target={waMe ? "_blank" : undefined}
          rel={waMe ? "noopener noreferrer" : undefined}
          className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium py-2.5 px-3 flex items-center justify-center gap-1.5 transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      </div>
    </article>
  );
}
