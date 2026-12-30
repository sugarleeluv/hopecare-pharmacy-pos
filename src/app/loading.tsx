import React from "react";

export default function StorefrontLoading() {
  return (
    <div
      className="flex-1 bg-[var(--surface-canvas)] animate-pulse"
      aria-busy="true"
    >
      {/* Hero placeholder */}
      <div className="w-full min-h-[540px] sm:min-h-[600px] bg-gradient-to-b from-slate-200/70 via-slate-200/50 to-slate-300/40 dark:from-slate-800/70 dark:to-slate-900/60" />

      {/* Bento sheet placeholder */}
      <div className="-mt-8 relative z-10 rounded-t-[28px] bg-white dark:bg-[#0A0F1C] border-t border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 p-6 flex items-center justify-between gap-4"
              >
                <div className="space-y-3 flex-1">
                  <div className="h-5 w-44 rounded-lg bg-slate-200/90 dark:bg-white/10" />
                  <div className="h-3.5 w-56 max-w-full rounded-full bg-slate-200/60 dark:bg-white/5" />
                </div>
                <div className="w-28 h-28 rounded-xl bg-slate-200/70 dark:bg-white/10 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
