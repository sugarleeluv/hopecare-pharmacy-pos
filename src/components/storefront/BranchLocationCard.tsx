"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  Phone,
  ExternalLink,
  MessageCircle,
  ShoppingBag,
  Store,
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
  compact?: boolean;
}

export function BranchLocationCard({
  branch,
  showMap = true,
  compact = false,
}: BranchLocationCardProps) {
  const router = useRouter();
  const { setActiveBranchId } = useHopeCare();

  const fallback =
    OFFICIAL_BRANCH_BY_CODE[branch.code as "SMG" | "BYM" | "YK"] ?? null;
  const address = branch.address || fallback?.address || "";
  const city = branch.city || fallback?.city || "";
  const whatsapp = branch.whatsapp || branch.phone || fallback?.whatsapp || "";
  const waMe = formatWhatsappWaMe(whatsapp);
  const mapsUrl = branch.mapsUrl || fallback?.mapsUrl || "";
  const operationalHours =
    branch.operationalHours ||
    `${branch.openTime || "08:00"} - ${branch.closeTime || "21:00"} WIB`;
  const embedUrl =
    branch.mapsEmbedUrl && branch.mapsEmbedUrl.includes("output=embed")
      ? branch.mapsEmbedUrl
      : buildGoogleMapsEmbedUrl(address);

  const handleShopBranch = () => {
    setActiveBranchId(branch.id);
    router.push("/katalog");
  };

  return (
    <article className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-[#0B2545] text-white font-mono text-[11px] font-bold shrink-0">
              {branch.code}
            </span>
            <span className="text-[11px] font-medium text-slate-500 truncate">
              {city}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
              branch.isCurrentlyOpen
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${
                branch.isCurrentlyOpen ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {branch.isCurrentlyOpen ? "Buka" : "Tutup"}
          </span>
        </div>

        <h2 className="text-base font-extrabold text-[#0B2545] leading-snug flex items-center gap-2">
          <Store className="w-4 h-4 text-[#0077B6] shrink-0" aria-hidden="true" />
          <span>{branch.name}</span>
        </h2>
      </div>

      {/* Map Embed */}
      {showMap && (
        <div className="w-full h-48 bg-[#F4F8FB] border-b border-slate-100">
          <iframe
            title={`Peta lokasi ${branch.name}`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full border-0"
          />
        </div>
      )}

      {/* Details */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4 text-xs">
        <div className="space-y-2.5 text-slate-600">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#0077B6] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed text-[#1E293B]">{address}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#0077B6] shrink-0" aria-hidden="true" />
            <span className="tabular-nums font-medium text-[#0B2545]">
              Jam Operasional: {operationalHours}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Phone className="w-4 h-4 text-[#0077B6] shrink-0" aria-hidden="true" />
            <span className="tabular-nums font-medium text-[#0B2545]">
              WhatsApp: {whatsapp}
            </span>
          </div>

          {!branch.isCurrentlyOpen && (
            <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Cabang sedang tutup. Layanan pengambilan buka kembali pukul{" "}
              {branch.openTime || "08:00"} WIB.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className={`grid gap-2 pt-2 border-t border-slate-100 ${compact ? "grid-cols-2" : "grid-cols-1"}`}>
          <div className="grid grid-cols-2 gap-2">
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl border border-slate-200 hover:border-[#0077B6] bg-white hover:bg-[#F4F8FB] text-[#0B2545] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>Google Maps</span>
              </a>
            )}
            {waMe && (
              <a
                href={`https://wa.me/${waMe}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl border border-emerald-200 hover:border-emerald-400 bg-emerald-50/70 hover:bg-emerald-50 text-emerald-800 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Chat WhatsApp</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={handleShopBranch}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0B2545] hover:bg-[#0A4D7C] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
            <span>Belanja di Cabang Ini</span>
          </button>
        </div>
      </div>
    </article>
  );
}
