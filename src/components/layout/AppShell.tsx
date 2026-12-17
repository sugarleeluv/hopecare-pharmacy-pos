"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { HopeCareProvider } from "@/context/HopeCareContext";
import { CustomerNavbar } from "./CustomerNavbar";
import { CheckoutNavbar } from "./CheckoutNavbar";
import { Footer } from "./Footer";
import { GlobalToast } from "./GlobalToast";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { PrescriptionModal } from "@/components/storefront/PrescriptionModal";
import { HybridChatWidget } from "@/components/chat/HybridChatWidget";

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isInternalRoute =
    pathname?.startsWith("/admin") || pathname?.startsWith("/staff");
  const isCheckoutRoute = pathname?.startsWith("/checkout");

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F9FC]">
      {isInternalRoute ? null : isCheckoutRoute ? (
        <CheckoutNavbar />
      ) : (
        <CustomerNavbar />
      )}
      <div className="flex-1 flex flex-col">{children}</div>
      {!isInternalRoute && <Footer />}
      {!isInternalRoute && !isCheckoutRoute && <CartDrawer />}
      {!isInternalRoute && !isCheckoutRoute && <PrescriptionModal />}
      {!isInternalRoute && !isCheckoutRoute && <HybridChatWidget />}
      <GlobalToast />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <HopeCareProvider>
        <ShellInner>{children}</ShellInner>
      </HopeCareProvider>
    </MotionConfig>
  );
}
