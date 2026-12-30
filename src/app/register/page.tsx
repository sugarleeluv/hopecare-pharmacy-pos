import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  isMisconfiguredSecretInPublicKey,
  isSupabaseAuthConfigured,
} from "@/lib/supabase/config";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { CustomerAuthForm } from "@/components/auth/CustomerAuthForm";

export const dynamic = "force-dynamic";

interface RegisterPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
  }>;
}

export default async function CustomerRegisterPage({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;
  const safeCallback = sanitizeCallbackUrl(params.callbackUrl, "/");

  const user = await getAuthenticatedUser("customer");
  if (user && user.role === "customer" && !params.error) {
    redirect(safeCallback);
  }

  const googleEnabled = isSupabaseAuthConfigured();
  const googleConfigError = isMisconfiguredSecretInPublicKey()
    ? "oauth_invalid_public_key"
    : undefined;

  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F4F9FC] py-14 px-4 flex items-center justify-center text-xs text-[#475569]">
          Memuat halaman pendaftaran...
        </main>
      }
    >
      <CustomerAuthForm
        mode="register"
        googleEnabled={googleEnabled}
        googleConfigError={googleConfigError}
      />
    </Suspense>
  );
}
