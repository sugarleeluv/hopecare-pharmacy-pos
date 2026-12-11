"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { HopeCareProvider } from "@/context/HopeCareContext";
import { TopUtilityBar } from "./TopUtilityBar";
import { CustomerNavbar } from "./CustomerNavbar";
import { Footer } from "./Footer";
import { GlobalToast } from "./GlobalToast";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { PrescriptionModal } from "@/components/storefront/PrescriptionModal";
import { HybridChatWidget } from "@/components/chat/HybridChatWidget";

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isInternalRoute =
    pathname?.startsWith("/admin") || pathname?.startsWith("/staff");

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {isInternalRoute ? <TopUtilityBar /> : <CustomerNavbar />}
      <div className="flex-1 flex flex-col">{children}</div>
      {!isInternalRoute && <Footer />}
      {!isInternalRoute && <CartDrawer />}
      {!isInternalRoute && <PrescriptionModal />}
      {!isInternalRoute && <HybridChatWidget />}
      <GlobalToast />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <HopeCareProvider>
      <ShellInner>{children}</ShellInner>
    </HopeCareProvider>
  );
}
