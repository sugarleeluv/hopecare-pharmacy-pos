"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { HopeCareProvider } from "@/context/HopeCareContext";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { CustomerNavbar } from "./CustomerNavbar";
import { CheckoutNavbar } from "./CheckoutNavbar";
import { Footer } from "./Footer";
import { GlobalToast } from "./GlobalToast";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { PrescriptionModal } from "@/components/storefront/PrescriptionModal";
import { HybridChatWidget } from "@/components/chat/HybridChatWidget";
import { StorefrontInstallBanner } from "@/components/pwa/StorefrontInstallBanner";

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isInternalRoute =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/staff") ||
    pathname?.startsWith("/laporan") ||
    pathname?.startsWith("/owner") ||
    pathname?.startsWith("/log-keamanan");
  const isCheckoutRoute = pathname?.startsWith("/checkout");
  const isWhiteCanvasRoute =
    pathname === "/tentang" || pathname?.startsWith("/karier");

  return (
    <div
      className={`min-h-[100dvh] overflow-x-hidden max-w-full flex flex-col text-[var(--text-primary)] ${
        isWhiteCanvasRoute
          ? "bg-white dark:bg-[#0A0F1C]"
          : "bg-[var(--surface-canvas)]"
      }`}
    >
      {isInternalRoute ? null : isCheckoutRoute ? (
        <CheckoutNavbar />
      ) : (
        <CustomerNavbar />
      )}
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
      {!isInternalRoute && <Footer />}
      {!isInternalRoute && !isCheckoutRoute && <CartDrawer />}
      {!isInternalRoute && !isCheckoutRoute && <PrescriptionModal />}
      {!isInternalRoute && !isCheckoutRoute && <HybridChatWidget />}
      {!isInternalRoute && <StorefrontInstallBanner />}
      <GlobalToast />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <HopeCareProvider>
          <ShellInner>{children}</ShellInner>
        </HopeCareProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
