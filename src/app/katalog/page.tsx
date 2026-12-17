import React, { Suspense } from "react";
import { CatalogView } from "@/components/catalog/CatalogView";

export default function KatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 bg-[#F4F8FB] py-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto h-96 bg-white rounded-2xl border border-slate-200/70 animate-pulse" />
        </div>
      }
    >
      <CatalogView />
    </Suspense>
  );
}
