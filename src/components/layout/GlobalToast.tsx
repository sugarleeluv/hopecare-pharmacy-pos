"use client";

import React from "react";
import { Check, AlertCircle, Info } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function GlobalToast() {
  const { toast } = useHopeCare();

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      aria-atomic="true"
      className={`fixed bottom-6 left-6 z-[90] print-hidden transition-[transform,opacity] duration-200 ease-clinical pointer-events-none flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#0B2545] text-[#FFFFFF] shadow-2xl max-w-md border border-[#0A4D7C] ${
        toast.visible ? "translate-y-0 opacity-100" : "translate-y-12 opacity-0"
      }`}
    >
      <div
        aria-hidden="true"
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          toast.type === "error"
            ? "bg-[#FEE2E2]/20 text-[#FCA5A5]"
            : toast.type === "info"
            ? "bg-[#0077B6]/35 text-[#22C6E5]"
            : "bg-[#06D6A0]/20 text-[#06D6A0]"
        }`}
      >
        {toast.type === "error" ? (
          <AlertCircle className="w-4 h-4" />
        ) : toast.type === "info" ? (
          <Info className="w-4 h-4" />
        ) : (
          <Check className="w-4 h-4" />
        )}
      </div>
      <span className="text-xs font-semibold leading-snug">{toast.message}</span>
    </div>
  );
}
