import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  isMisconfiguredSecretInPublicKey,
  isSupabaseAuthConfigured,
} from "@/lib/supabase/config";
import { isReportRoute, sanitizeCallbackUrl } from "@/lib/callback-url";
import { canAccessReports } from "@/lib/session-token";
import { CustomerAuthForm } from "@/components/auth/CustomerAuthForm";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    mode?: string;
    portal?: string;
    role?: string;
  }>;
}

export default async function CustomerLoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const safeCallback = sanitizeCallbackUrl(params.callbackUrl, "/");
  const initialPortal: "customer" | "staff" =
    params.portal === "staff" || params.role === "staff" ? "staff" : "customer";

  if (params.mode === "register") {
    const target =
      safeCallback !== "/"
        ? `/register?callbackUrl=${encodeURIComponent(safeCallback)}`
        : "/register";
    redirect(target);
  }

  const user =
    !isReportRoute(params.callbackUrl) && initialPortal === "customer"
      ? await getAuthenticatedUser("customer")
      : await getAuthenticatedUser();
  if (user && !params.error) {
    if (isReportRoute(params.callbackUrl) && canAccessReports(user.role)) {
      redirect(
        sanitizeCallbackUrl(params.callbackUrl, "/admin/reports", {
          role: user.role,
        })
      );
    }
    if (user.role === "customer") {
      redirect(safeCallback);
    }
  }

  const googleEnabled = isSupabaseAuthConfigured();
  const googleConfigError = isMisconfiguredSecretInPublicKey()
    ? "oauth_invalid_public_key"
    : undefined;

  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F8FAFC] dark:bg-[#0A0F1C] py-14 px-4 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          Memuat halaman masuk...
        </main>
      }
    >
      <CustomerAuthForm
        mode="login"
        googleEnabled={googleEnabled}
        googleConfigError={googleConfigError}
        initialPortal={initialPortal}
      />
    </Suspense>
  );
}
