import React from "react";

export default function KatalogLoading() {
  return (
    <div
      className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] px-4 sm:px-6 lg:px-8 pt-4 pb-16 animate-pulse"
      aria-busy="true"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-36 rounded-3xl bg-slate-200/70 dark:bg-white/10" />
        <div className="flex gap-6 items-start">
          <aside className="hidden lg:block w-[220px] shrink-0 h-80 rounded-2xl bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10" />
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <div
                key={idx}
                className="rounded-[24px] bg-white dark:bg-[#11192B] border border-slate-200/70 dark:border-white/10 p-3 space-y-3"
              >
                <div className="h-[106px] rounded-[18px] bg-slate-100 dark:bg-white/5" />
                <div className="h-3.5 w-4/5 rounded-full bg-slate-200/80 dark:bg-white/10" />
                <div className="h-3 w-1/2 rounded-full bg-slate-100 dark:bg-white/5" />
                <div className="h-8 w-full rounded-full bg-blue-50/90 dark:bg-blue-500/15" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
