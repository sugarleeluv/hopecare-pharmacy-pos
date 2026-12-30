import { NextRequest, NextResponse } from "next/server";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import { createRouteSupabaseClient } from "@/lib/supabase/server";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session-token";

const OAUTH_CTX_COOKIE_NAME = "hopecare_oauth_ctx";

function readOAuthContext(request: NextRequest): {
  mode?: "login" | "register";
  next?: string;
} {
  const raw = request.cookies.get(OAUTH_CTX_COOKIE_NAME)?.value;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as {
      mode?: unknown;
      next?: unknown;
    };
    return {
      mode:
        parsed.mode === "register"
          ? "register"
          : parsed.mode === "login"
            ? "login"
            : undefined,
      next: typeof parsed.next === "string" ? parsed.next : undefined,
    };
  } catch {
    return {};
  }
}

function getRedirectBase(request: NextRequest): string {
  const { origin } = new URL(request.url);
  const isLocalEnv = process.env.NODE_ENV === "development";
  if (isLocalEnv) return origin;

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return origin;
}

function buildErrorRedirect(
  baseUrl: string,
  mode: "login" | "register",
  errorCode: string,
  nextPath: string
): NextResponse {
  const target = new URL(`/${mode}`, baseUrl);
  target.searchParams.set("error", errorCode);
  if (nextPath && nextPath !== "/") {
    target.searchParams.set("callbackUrl", nextPath);
  }
  const response = NextResponse.redirect(target);
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(OAUTH_CTX_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const baseUrl = getRedirectBase(request);
  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthCtx = readOAuthContext(request);
  const rawMode = searchParams.get("mode") ?? oauthCtx.mode;
  const mode: "login" | "register" =
    rawMode === "register" ? "register" : "login";
  const next = sanitizeCallbackUrl(
    searchParams.get("next") ?? oauthCtx.next,
    "/"
  );

  if (oauthError) {
    const errDesc = searchParams.get("error_description") ?? "";
    if (oauthError !== "access_denied") {
      console.error("GET /auth/callback provider error:", oauthError, errDesc);
    }
    const mappedCode =
      oauthError === "access_denied" ? "oauth_cancelled" : "oauth_provider_error";
    return buildErrorRedirect(baseUrl, mode, mappedCode, next);
  }

  if (!isSupabaseAuthConfigured()) {
    return buildErrorRedirect(baseUrl, mode, "oauth_not_configured", next);
  }

  if (!code) {
    return buildErrorRedirect(baseUrl, mode, "oauth_state_invalid", next);
  }

  const { supabase, applyCookies } = createRouteSupabaseClient(request);

  try {
    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error(
        "GET /auth/callback exchangeCodeForSession error:",
        exchangeError.message
      );
      return applyCookies(
        buildErrorRedirect(baseUrl, mode, "oauth_pkce_failed", next)
      );
    }

    let resolvedUser = exchangeData?.user ?? null;
    if (!resolvedUser) {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        console.error("GET /auth/callback getUser error:", userError?.message);
        await supabase.auth.signOut();
        return applyCookies(
          buildErrorRedirect(baseUrl, mode, "oauth_failed", next)
        );
      }
      resolvedUser = userData.user;
    }

    const syncResult = await syncSupabaseUserToPrisma(resolvedUser);
    if (!syncResult.ok) {
      await supabase.auth.signOut();
      return applyCookies(
        buildErrorRedirect(baseUrl, mode, syncResult.errorCode, next)
      );
    }

    const sessionToken = await signSessionToken({
      userId: syncResult.user.id,
      name: syncResult.user.name,
      email: syncResult.user.email,
      role: "customer",
      branchId: null,
      tokenVersion: syncResult.user.tokenVersion,
    });

    const destination = new URL(next, baseUrl);
    const response = NextResponse.redirect(destination);

    // Attach Supabase Auth session cookies
    applyCookies(response);

    // Attach Hopecare HttpOnly customer session cookie for seamless compatibility
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    response.cookies.set(OAUTH_CTX_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    const errObj =
      error && typeof error === "object"
        ? (error as { name?: string; code?: string; message?: string })
        : {};
    const errName = errObj.name ?? "";
    const errCode = errObj.code ?? "";
    const errMessage = errObj.message ?? "";
    console.error("GET /auth/callback error:", {
      name: errName || "Error",
      code: errCode || undefined,
      message: errMessage || String(error),
    });
    const mappedCode = errMessage.includes("AUTH_SECRET")
      ? "oauth_secret_missing"
      : errName.includes("Prisma") ||
          errMessage.includes("Prisma") ||
          errMessage.toLowerCase().includes("can't reach database")
        ? "oauth_db_failed"
        : "oauth_failed";
    return applyCookies(buildErrorRedirect(baseUrl, mode, mappedCode, next));
  }
}
