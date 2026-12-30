import React from "react";

export function AdminPanelSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
          >
            <div className="h-3 w-24 rounded-full bg-slate-200/70" />
            <div className="h-6 w-28 rounded-lg bg-slate-200/90" />
            <div className="h-2.5 w-20 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between gap-3">
          <div className="h-4 w-44 rounded-lg bg-slate-200/80" />
          <div className="h-8 w-36 rounded-full bg-slate-100" />
        </div>
        <div className="space-y-2.5 pt-2">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-10 w-full rounded-xl bg-slate-100/80"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminFullPageSkeleton() {
  return (
    <div
      className="min-h-[100dvh] w-full bg-[#F4F8FD] flex flex-col lg:flex-row gap-4 p-4 sm:p-5 animate-pulse"
      aria-busy="true"
    >
      {/* Sidebar Skeleton (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-4 rounded-[28px] bg-white/95 border border-slate-200/70 p-4 shadow-xs">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-slate-200/80" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-24 rounded-full bg-slate-200/90" />
            <div className="h-2.5 w-16 rounded-full bg-slate-100" />
          </div>
        </div>
        <div className="space-y-2 pt-3">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className={`h-9 rounded-full ${
                i === 0 ? "bg-blue-50/90" : "bg-slate-100/80"
              }`}
            />
          ))}
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <div className="flex-1 min-w-0 space-y-4">
        <div className="h-16 rounded-2xl bg-white/95 border border-slate-200/70 px-5 flex items-center justify-between">
          <div className="h-5 w-40 rounded-lg bg-slate-200/80" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-36 rounded-full bg-slate-100" />
            <div className="h-9 w-24 rounded-full bg-blue-50/90" />
          </div>
        </div>
        <AdminPanelSkeleton />
      </div>
    </div>
  );
}
