"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, X } from "lucide-react";

const DISMISS_STORAGE_KEY = "hopecare-pwa-install-dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function isRunningStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const mediaStandalone = window.matchMedia?.(
    "(display-mode: standalone)"
  ).matches;
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(mediaStandalone || iosStandalone);
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return isIosDevice && isSafari && !isOtherBrowser;
}

export function InstallPwaPrompt() {
  const pathname = usePathname();
  const isInternalRoute =
    Boolean(pathname?.startsWith("/admin")) ||
    Boolean(pathname?.startsWith("/staff")) ||
    Boolean(pathname?.startsWith("/laporan")) ||
    Boolean(pathname?.startsWith("/owner")) ||
    Boolean(pathname?.startsWith("/log-keamanan"));

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (isRunningStandalone()) {
      setDismissed(true);
      return;
    }

    try {
      if (window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        setDismissed(true);
        return;
      }
    } catch {
      // ignore storage access issues
    }

    setDismissed(false);

    if (isIosSafari()) {
      setShowIosHint(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosHint(false);
    setDeferredPrompt(null);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        handleDismiss();
      } else {
        setDeferredPrompt(null);
      }
    } catch {
      setDeferredPrompt(null);
    }
  };

  if (!isInternalRoute || dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install Aplikasi HopeCare"
      className="fixed left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 print-hidden"
    >
      <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.18)] rounded-2xl p-3.5 flex items-center gap-3">
        <img
          src="/icon-192x192.webp"
          alt="HopeCare"
          className="w-10 h-10 rounded-xl border border-slate-100 shrink-0 object-cover"
        />

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 leading-tight">
            HopeCare Apotek
          </p>
          {showIosHint && !deferredPrompt ? (
            <p className="text-[11px] text-slate-600 leading-snug mt-0.5 flex flex-wrap items-center gap-1">
              <span>Install di iPhone/iPad: tap ikon</span>
              <Share
                className="w-3.5 h-3.5 text-blue-600 inline shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Share lalu pilih &apos;Add to Home Screen&apos;</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
              Pasang aplikasi untuk akses cepat &amp; tampilan penuh.
            </p>
          )}
        </div>

        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full bg-blue-50/90 hover:bg-blue-100/80 text-blue-600 border border-blue-100/80 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="whitespace-nowrap">Install Aplikasi</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup panduan install aplikasi"
          className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
