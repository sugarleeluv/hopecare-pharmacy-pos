import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  isStaffRole,
  verifySessionToken,
} from "@/lib/session-token";
import { isReportRoute } from "@/lib/callback-url";

async function getStaffSession(request: NextRequest) {
  const staffToken = request.cookies.get(STAFF_SESSION_COOKIE_NAME)?.value;
  const staffSession = await verifySessionToken(staffToken);
  if (staffSession && isStaffRole(staffSession.role)) return staffSession;

  const legacyToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const legacySession = await verifySessionToken(legacyToken);
  if (legacySession && isStaffRole(legacySession.role)) return legacySession;

  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const callbackUrl = new URL("/auth/callback", request.url);
    callbackUrl.search = request.nextUrl.search;
    return NextResponse.redirect(callbackUrl);
  }

  // Protect report routes (/admin/reports, /laporan) -> redirect unauthenticated users to /login?callbackUrl=...
  if (isReportRoute(pathname)) {
    const staffSession = await getStaffSession(request);
    if (staffSession) {
      return NextResponse.next();
    }

    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    if (!customerSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Authenticated non-staff proceeds to Server Component which renders 403 Forbidden UI
    return NextResponse.next();
  }

  // Protect internal portal routes strictly for authenticated internal staff
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/log-keamanan") ||
    pathname.startsWith("/owner")
  ) {
    if (pathname === "/admin/login") {
      return NextResponse.redirect(new URL("/staff/login", request.url));
    }

    const staffSession = await getStaffSession(request);
    if (staffSession) {
      return NextResponse.next();
    }

    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);

    const loginUrl = new URL("/staff/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    if (customerSession && !isStaffRole(customerSession.role)) {
      loginUrl.searchParams.set("authError", "staff_only");
    }
    return NextResponse.redirect(loginUrl);
  }

  // Protect /checkout and /profile for customer session
  if (pathname.startsWith("/checkout") || pathname.startsWith("/profile")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);

    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      if (pathname.startsWith("/checkout")) {
        loginUrl.searchParams.set("reason", "checkout");
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect direct pharmacist chat routes (customer or staff)
  if (
    pathname.startsWith("/prescription-chat") ||
    pathname.startsWith("/chat/apoteker")
  ) {
    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    const staffSession = await getStaffSession(request);

    if (!customerSession && !staffSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/laporan/:path*",
    "/log-keamanan/:path*",
    "/owner/:path*",
    "/checkout/:path*",
    "/profile/:path*",
    "/prescription-chat/:path*",
    "/chat/apoteker/:path*",
  ],
};
