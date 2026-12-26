"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { useHopeCare } from "@/context/HopeCareContext";

function KonsultasiContent() {
  const searchParams = useSearchParams();
  const { openChat, activeBranch } = useHopeCare();
  const produkSlug = searchParams.get("produk");

  useEffect(() => {
    openChat("pharmacist_live");
  }, [openChat]);

  return (
    <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-16 px-4 flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/80 dark:border-white/10 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-[#0B57D0] dark:text-blue-400 mx-auto flex items-center justify-center">
          <MessageCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          Konsultasi Apoteker SIPA
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Anda terhubung dengan{" "}
          <strong className="text-slate-800 dark:text-slate-200">
            {activeBranch?.pharmacistName ?? "Apoteker PJ"}
          </strong>{" "}
          (Cabang {activeBranch?.shortName ?? "HopeCare"})
          {produkSlug ? ` untuk pertanyaan seputar ${produkSlug.replace(/-/g, " ")}.` : "."}
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => openChat("pharmacist_live")}
            className="flex-1 rounded-xl bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold py-2.5 px-4 transition-colors cursor-pointer"
          >
            Buka Ruang Chat
          </button>
          <Link
            href="/katalog"
            className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 text-xs font-semibold py-2.5 px-4 transition-colors"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function KonsultasiPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-16 px-4 text-center text-xs text-slate-400">
          Menghubungkan ke Apoteker...
        </main>
      }
    >
      <KonsultasiContent />
    </Suspense>
  );
}
