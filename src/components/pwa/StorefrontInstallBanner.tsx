"use client";

import React from "react";
import { Download, Share, X } from "lucide-react";
import { usePwaInstall } from "@/hooks/usePwaInstall";

const STOREFRONT_DISMISS_KEY = "hopecare-storefront-pwa-dismissed-at";

export function StorefrontInstallBanner() {
  const {
    isStandalone,
    isIosSafariDevice,
    canPromptInstall,
    isDismissed,
    triggerInstall,
    dismiss,
  } = usePwaInstall({
    dismissKey: STOREFRONT_DISMISS_KEY,
    dismissDurationDays: 7,
  });

  if (isStandalone || isDismissed || (!canPromptInstall && !isIosSafariDevice)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Pasang aplikasi HopeCare"
      className="md:hidden fixed left-3 right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 print-hidden"
    >
      <div className="bg-white/95 dark:bg-[#11192B]/95 backdrop-blur-md border border-slate-200/90 dark:border-white/15 shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] rounded-2xl px-3.5 py-2.5 flex items-center gap-3">
        <img
          src="/icon-192x192.webp"
          alt="HopeCare"
          className="w-9 h-9 rounded-xl border border-slate-100 dark:border-white/10 shrink-0 object-cover"
        />

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate">
            Pasang aplikasi HopeCare
          </p>
          {isIosSafariDevice && !canPromptInstall ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 flex flex-wrap items-center gap-1">
              <span>Tap ikon</span>
              <Share
                className="w-3.5 h-3.5 text-[#0B57D0] dark:text-blue-400 inline shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Share lalu pilih &apos;Add to Home Screen&apos;</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
              Pesan obat &amp; konsultasi apoteker lebih cepat.
            </p>
          )}
        </div>

        {canPromptInstall && (
          <button
            type="button"
            onClick={() => void triggerInstall()}
            className="min-h-[36px] px-3.5 rounded-full bg-[#0B57D0] hover:bg-[#0947AD] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>Install</span>
          </button>
        )}

        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup banner pasang aplikasi"
          className="min-w-[36px] min-h-[36px] rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

export function StorefrontNavbarInstallButton() {
  const { isStandalone, canPromptInstall, triggerInstall } = usePwaInstall({
    dismissKey: STOREFRONT_DISMISS_KEY,
    dismissDurationDays: 7,
  });

  if (isStandalone || !canPromptInstall) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void triggerInstall()}
      className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-blue-50/90 hover:bg-blue-100/80 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 text-[#0B57D0] dark:text-blue-300 border border-blue-100/80 dark:border-blue-400/25 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
    >
      <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      <span>Install App</span>
    </button>
  );
}
