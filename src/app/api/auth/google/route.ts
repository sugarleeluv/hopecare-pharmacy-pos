import { NextRequest, NextResponse } from "next/server";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import {
  isMisconfiguredSecretInPublicKey,
  isSupabaseAuthConfigured,
} from "@/lib/supabase/config";
import { createRouteSupabaseClient } from "@/lib/supabase/server";

function getRequestOrigin(request: NextRequest): string {
  const isLocalEnv = process.env.NODE_ENV === "development";
  if (!isLocalEnv) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (forwardedProto && forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`;
    }
  }
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const { searchParams } = request.nextUrl;
  const mode: "login" | "register" =
    searchParams.get("mode") === "register" ? "register" : "login";
  const callbackUrl = sanitizeCallbackUrl(searchParams.get("callbackUrl"), "/");

  if (!isSupabaseAuthConfigured()) {
    const fallbackUrl = new URL(`/${mode}`, origin);
    fallbackUrl.searchParams.set(
      "error",
      isMisconfiguredSecretInPublicKey()
        ? "oauth_invalid_public_key"
        : "oauth_not_configured"
    );
    if (callbackUrl !== "/") {
      fallbackUrl.searchParams.set("callbackUrl", callbackUrl);
    }
    return NextResponse.redirect(fallbackUrl);
  }

  try {
    const { supabase, applyCookies } = createRouteSupabaseClient(request);

    const redirectToUrl = new URL("/auth/callback", origin);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectToUrl.toString(),
        skipBrowserRedirect: true,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error || !data?.url) {
      console.error(
        "GET /api/auth/google Supabase signInWithOAuth error:",
        error?.message
      );
      const errMsg = (error?.message || "").toLowerCase();
      const mappedErr =
        errMsg.includes("provider is not enabled") ||
        errMsg.includes("unsupported provider")
          ? "oauth_provider_disabled"
          : "oauth_failed";
      const fallbackUrl = new URL(`/${mode}`, origin);
      fallbackUrl.searchParams.set("error", mappedErr);
      if (callbackUrl !== "/") {
        fallbackUrl.searchParams.set("callbackUrl", callbackUrl);
      }
      return applyCookies(NextResponse.redirect(fallbackUrl));
    }

    // Forward PKCE code verifier cookies on the redirect to Supabase Auth
    const redirectResponse = applyCookies(NextResponse.redirect(data.url));
    redirectResponse.cookies.set(
      "hopecare_oauth_ctx",
      encodeURIComponent(JSON.stringify({ mode, next: callbackUrl })),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      }
    );
    return redirectResponse;
  } catch (error) {
    console.error("GET /api/auth/google error:", error);
    const fallbackUrl = new URL(`/${mode}`, origin);
    fallbackUrl.searchParams.set("error", "oauth_failed");
    if (callbackUrl !== "/") {
      fallbackUrl.searchParams.set("callbackUrl", callbackUrl);
    }
    return NextResponse.redirect(fallbackUrl);
  }
}
