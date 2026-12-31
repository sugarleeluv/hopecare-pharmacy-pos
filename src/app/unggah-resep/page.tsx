import React, { Suspense } from "react";
import { UploadPrescriptionView } from "@/components/storefront/UploadPrescriptionView";
import { getGoSendFlatFee } from "@/lib/shipping";

export const metadata = {
  title: "Unggah Resep Dokter | HopeCare Apotek",
  description:
    "Unggah foto atau PDF resep dokter untuk diverifikasi Apoteker ber-SIPA HopeCare Apotek.",
};

export default function UnggahResepPage() {
  const gosendFlatFee = getGoSendFlatFee();

  return (
    <Suspense
      fallback={
        <div className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-14 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto h-96 bg-white dark:bg-[#11192B] rounded-2xl border border-slate-200/70 dark:border-white/10 animate-pulse" />
        </div>
      }
    >
      <UploadPrescriptionView gosendFlatFee={gosendFlatFee} />
    </Suspense>
  );
}
