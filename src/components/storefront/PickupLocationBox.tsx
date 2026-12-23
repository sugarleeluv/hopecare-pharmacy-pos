"use client";

import React from "react";
import { MapPin, Clock, ExternalLink, Store } from "lucide-react";
import type { BranchDTO } from "@/types/hopecare";
import { OFFICIAL_BRANCH_BY_CODE } from "@/lib/branches-config";

interface PickupLocationBoxProps {
  branch: BranchDTO | null;
}

export function PickupLocationBox({ branch }: PickupLocationBoxProps) {
  if (!branch) return null;

  const fallback =
    OFFICIAL_BRANCH_BY_CODE[branch.code as "SMG" | "BYM" | "YK"] ?? null;
  const address = branch.address || fallback?.address || "";
  const mapsUrl = branch.mapsUrl || fallback?.mapsUrl || "";
  const operationalHours =
    branch.operationalHours ||
    `${branch.openTime || "08:00"} - ${branch.closeTime || "21:00"} WIB`;
  const isOpen = branch.isCurrentlyOpen;

  return (
    <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-slate-200 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-bold text-[#0B2545] flex items-center gap-1.5">
          <Store className="w-3.5 h-3.5 text-[#0077B6]" aria-hidden="true" />
          <span>Titik Pengambilan: {branch.name}</span>
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isOpen
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-amber-50 text-amber-800 border border-amber-200"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              isOpen ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          {isOpen ? "Buka" : "Tutup"}
        </span>
      </div>

      <p className="text-[11px] text-slate-600 flex items-start gap-1.5 leading-relaxed">
        <MapPin className="w-3.5 h-3.5 text-[#0077B6] shrink-0 mt-0.5" aria-hidden="true" />
        <span>{address}</span>
      </p>

      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
        <span className="text-[11px] text-slate-600 flex items-center gap-1.5 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#0077B6] shrink-0" aria-hidden="true" />
          <span>Jam Operasional: {operationalHours}</span>
        </span>

        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0077B6] hover:text-[#0B2545] underline underline-offset-2"
          >
            <span>Lihat di Google Maps</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        )}
      </div>

      {!isOpen && (
        <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          Cabang sedang tutup dan akan buka kembali pukul{" "}
          {branch.openTime || "08:00"} WIB.
        </p>
      )}
    </div>
  );
}
