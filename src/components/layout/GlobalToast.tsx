"use client";

import React from "react";
import { Check, AlertCircle, Info } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

export function GlobalToast() {
  const { toast } = useHopeCare();

  return (
    <div
      className={`fixed bottom-6 left-6 z-[70] transition-all duration-300 pointer-events-none flex items-center gap-3 px-4 py-3 rounded-2xl bg-navy text-white shadow-2xl max-w-md border border-navy-light ${
        toast.visible ? "translate-y-0 opacity-100" : "translate-y-24 opacity-0"
      }`}
    >
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          toast.type === "error"
            ? "bg-rose-500/20 text-rose-400"
            : toast.type === "info"
            ? "bg-royal/30 text-cyan-light"
            : "bg-cyan/20 text-cyan"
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
