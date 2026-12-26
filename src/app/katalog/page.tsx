import React, { Suspense } from "react";
import { CatalogView } from "@/components/catalog/CatalogView";

export default function KatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto h-96 bg-white dark:bg-[#11192B] rounded-2xl border border-slate-200/70 dark:border-white/10 animate-pulse" />
        </div>
      }
    >
      <CatalogView />
    </Suspense>
  );
}
