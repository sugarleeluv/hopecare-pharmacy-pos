"use client";

import { useCallback, useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedListenersBound = false;
const promptSubscribers = new Set<
  (event: BeforeInstallPromptEvent | null) => void
>();
const installedSubscribers = new Set<() => void>();

function notifyPromptSubscribers() {
  promptSubscribers.forEach((cb) => cb(sharedDeferredPrompt));
}

function bindGlobalInstallListeners() {
  if (typeof window === "undefined" || sharedListenersBound) return;
  sharedListenersBound = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyPromptSubscribers();
  });

  window.addEventListener("appinstalled", () => {
    sharedDeferredPrompt = null;
    notifyPromptSubscribers();
    installedSubscribers.forEach((cb) => cb());
  });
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

function isDismissedRecently(key: string, durationDays: number): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp) || timestamp <= 0) return false;
    return Date.now() - timestamp < durationDays * DAY_MS;
  } catch {
    return false;
  }
}

interface UsePwaInstallOptions {
  dismissKey: string;
  dismissDurationDays?: number;
}

export function usePwaInstall({
  dismissKey,
  dismissDurationDays = 7,
}: UsePwaInstallOptions) {
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIosSafariDevice, setIsIosSafariDevice] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    bindGlobalInstallListeners();

    const standaloneNow = isRunningStandalone();
    setIsStandalone(standaloneNow);
    setIsIosSafariDevice(isIosSafari());
    setDeferredPrompt(sharedDeferredPrompt);
    setIsDismissed(
      standaloneNow || isDismissedRecently(dismissKey, dismissDurationDays)
    );

    const onPromptChange = (evt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(evt);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setIsDismissed(true);
      setDeferredPrompt(null);
    };

    promptSubscribers.add(onPromptChange);
    installedSubscribers.add(onInstalled);

    const media = window.matchMedia?.("(display-mode: standalone)");
    const onMediaChange = (evt: MediaQueryListEvent) => {
      if (evt.matches) {
        setIsStandalone(true);
        setIsDismissed(true);
      }
    };
    media?.addEventListener?.("change", onMediaChange);

    return () => {
      promptSubscribers.delete(onPromptChange);
      installedSubscribers.delete(onInstalled);
      media?.removeEventListener?.("change", onMediaChange);
    };
  }, [dismissKey, dismissDurationDays]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(dismissKey, String(Date.now()));
    } catch {
      // ignore storage quota / privacy errors
    }
  }, [dismissKey]);

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    const promptEvent = sharedDeferredPrompt ?? deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      sharedDeferredPrompt = null;
      notifyPromptSubscribers();
      if (choice.outcome === "accepted") {
        dismiss();
        return true;
      }
      return false;
    } catch {
      sharedDeferredPrompt = null;
      notifyPromptSubscribers();
      return false;
    }
  }, [deferredPrompt, dismiss]);

  return {
    isStandalone,
    isIosSafariDevice,
    canPromptInstall: Boolean(deferredPrompt),
    isDismissed,
    triggerInstall,
    dismiss,
  };
}
