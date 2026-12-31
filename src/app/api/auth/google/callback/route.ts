import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeCallbackUrl } from "@/lib/callback-url";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import {
  OAUTH_STATE_COOKIE_NAME,
  exchangeGoogleCodeForProfile,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  verifyOAuthStateToken,
} from "@/lib/google-oauth";
import {
  SESSION_COOKIE_NAME,
  isStaffRole,
  signSessionToken,
} from "@/lib/session-token";

function getRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return request.nextUrl.origin;
}

function redirectWithError(
  origin: string,
  mode: "login" | "register",
  errorCode: string,
  callbackUrl: string
): NextResponse {
  const target = new URL(`/${mode}`, origin);
  target.searchParams.set("error", errorCode);
  if (callbackUrl && callbackUrl !== "/") {
    target.searchParams.set("callbackUrl", callbackUrl);
  }
  const response = NextResponse.redirect(target);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const { searchParams } = request.nextUrl;

  const rawStateCookie = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;
  const parsedCookie = verifyOAuthStateToken(rawStateCookie);
  const mode: "login" | "register" =
    parsedCookie?.mode === "register" ? "register" : "login";
  const safeCallback = sanitizeCallbackUrl(parsedCookie?.callbackUrl);

  const oauthError = searchParams.get("error");
  if (oauthError) {
    const mappedCode =
      oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return redirectWithError(origin, mode, mappedCode, safeCallback);
  }

  if (!isGoogleOAuthConfigured()) {
    if (isSupabaseAuthConfigured() && searchParams.get("code")) {
      return NextResponse.redirect(
        new URL(`/auth/callback${request.nextUrl.search}`, origin)
      );
    }
    return redirectWithError(origin, mode, "oauth_not_configured", safeCallback);
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (!parsedCookie || !code || !state || parsedCookie.state !== state) {
    return redirectWithError(origin, mode, "oauth_state_invalid", safeCallback);
  }

  try {
    const redirectUri = getGoogleRedirectUri(origin);
    const profile = await exchangeGoogleCodeForProfile({
      code,
      codeVerifier: parsedCookie.codeVerifier,
      redirectUri,
    });

    if (!profile.emailVerified) {
      return redirectWithError(
        origin,
        mode,
        "oauth_unverified_email",
        safeCallback
      );
    }

    // Safe account lookup: match Google sub first, then verified email
    let user = await prisma.user.findUnique({
      where: { googleId: profile.sub },
    });

    if (!user) {
      user = await prisma.user.findUnique({
        where: { email: profile.email },
      });
    }

    if (user) {
      if (!user.isActive) {
        return redirectWithError(origin, mode, "account_disabled", safeCallback);
      }

      if (isStaffRole(user.role)) {
        return redirectWithError(
          origin,
          mode,
          "staff_portal_required",
          safeCallback
        );
      }

      const nextProvider = user.passwordHash ? "hybrid" : "google";
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId ?? profile.sub,
          avatarUrl: profile.picture ?? user.avatarUrl,
          authProvider: nextProvider,
          name: user.name?.trim() ? user.name : profile.name,
        },
      });
    } else {
      // New account defaults to customer role
      user = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          passwordHash: null,
          avatarUrl: profile.picture,
          authProvider: "google",
          googleId: profile.sub,
          isActive: true,
          role: "customer",
          branchId: null,
        },
      });
    }

    const sessionToken = await signSessionToken({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: "customer",
      branchId: null,
      tokenVersion: user.tokenVersion,
    });

    const destination = new URL(safeCallback, origin);
    const response = NextResponse.redirect(destination);

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    response.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("GET /api/auth/google/callback error:", error);
    return redirectWithError(origin, mode, "oauth_failed", safeCallback);
  }
}
