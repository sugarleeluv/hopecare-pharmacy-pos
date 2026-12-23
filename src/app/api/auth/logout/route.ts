import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import { createRouteSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const portalParam = request.nextUrl.searchParams.get("portal");
  const portal =
    portalParam === "staff"
      ? "staff"
      : portalParam === "customer"
      ? "customer"
      : undefined;

  await clearSessionCookie(portal);

  const response = NextResponse.json({ message: "Berhasil keluar dari sesi." });

  // Sign out Supabase Auth only for customer/global logout so staff logout stays segregated
  if (portal !== "staff" && isSupabaseAuthConfigured()) {
    try {
      const { supabase, applyCookies } = createRouteSupabaseClient(request);
      await supabase.auth.signOut();
      applyCookies(response);
    } catch (error) {
      console.error("POST /api/auth/logout supabase signOut error:", error);
    }
  }

  return response;
}
