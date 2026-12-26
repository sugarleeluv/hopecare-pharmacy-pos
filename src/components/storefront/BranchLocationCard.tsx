"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  MapPin,
  Clock,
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
    <motion.article
      whileHover={{ y: -5 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-[26px] bg-white dark:bg-[#11192B] border p-4 sm:p-5 flex flex-col transition-colors ${
        isActive
          ? "border-[#0B57D0]/60 ring-2 ring-[#0B57D0]/15 shadow-[0_18px_38px_-12px_rgba(11,87,208,0.22),inset_0_2px_5px_rgba(255,255,255,0.95)] dark:shadow-[0_18px_38px_-12px_rgba(11,87,208,0.35),inset_0_1px_2px_rgba(255,255,255,0.1)]"
          : "border-white/90 dark:border-white/10 shadow-[0_14px_32px_-12px_rgba(11,87,208,0.14),0_4px_12px_-4px_rgba(15,23,42,0.05),inset_0_2px_4px_rgba(255,255,255,0.95)] hover:shadow-[0_20px_38px_-12px_rgba(11,87,208,0.2),inset_0_2px_6px_rgba(255,255,255,1)] dark:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.08)]"
      }`}
    >
      {/* Recessed 3D Clay Map Area at Top */}
      {showMap && (
        <div className="relative aspect-[16/10] w-full rounded-[20px] overflow-hidden bg-[#EBF2FE] dark:bg-slate-800 shadow-[inset_0_3px_8px_rgba(11,87,208,0.1)] border border-slate-200/50 dark:border-white/10">
          <iframe
            title={`Peta lokasi ${displayName}`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full border-0"
          />
        </div>
      )}

      {/* Header Kartu */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug truncate">
          {displayName}
        </h2>

        <span
          className={`rounded-full px-3 py-0.5 text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85)] ${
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
            className="w-4 h-4 text-[#0B57D0]/70 dark:text-blue-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed line-clamp-2">{address}</p>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#0B57D0]/70 dark:text-blue-400 shrink-0" aria-hidden="true" />
          <span className="tabular-nums font-medium">{formattedHours}</span>
        </div>
      </div>

      {/* Baris Tombol Aksi Tactile Clay Pill */}
      <div className="mt-5 pt-1 grid grid-cols-2 gap-2.5">
        {isActive ? (
          <div className="rounded-full bg-[#EBF2FE] dark:bg-[#0B57D0]/20 text-[#0B57D0] dark:text-blue-300 shadow-[inset_0_2px_5px_rgba(11,87,208,0.14),0_1px_0_rgba(255,255,255,0.85)] text-xs font-bold py-2.5 px-3 flex items-center justify-center gap-1.5 cursor-default">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cabang Aktif</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleShopBranch}
            className="rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-bold py-2.5 px-3 shadow-[0_8px_16px_-5px_rgba(11,87,208,0.48),inset_0_2px_3px_rgba(255,255,255,0.3)] active:scale-[0.97] transition-all cursor-pointer"
          >
            Belanja di Cabang Ini
          </button>
        )}

        <a
          href={waMe ? `https://wa.me/${waMe}` : "#"}
          target={waMe ? "_blank" : undefined}
          rel={waMe ? "noopener noreferrer" : undefined}
          className="rounded-full bg-[#F4F8FF] dark:bg-white/5 hover:bg-[#EBF2FE] dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_4px_10px_-4px_rgba(15,23,42,0.08)] border border-slate-200/70 dark:border-white/10 text-xs font-semibold py-2.5 px-3 flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      </div>
    </motion.article>
  );
}
