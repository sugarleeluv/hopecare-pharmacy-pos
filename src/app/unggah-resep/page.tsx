import React, { Suspense } from "react";
import { getGoSendFlatFee } from "@/lib/shipping";
import { UploadPrescriptionView } from "@/components/storefront/UploadPrescriptionView";

export default function UnggahResepPage() {
  const gosendFlatFee = getGoSendFlatFee();

  return (
    <Suspense
      fallback={
        <div className="flex-1 bg-[#F4F8FB] py-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto h-96 bg-white rounded-2xl border border-slate-200/70 animate-pulse" />
        </div>
      }
    >
      <UploadPrescriptionView gosendFlatFee={gosendFlatFee} />
    </Suspense>
  );
}
