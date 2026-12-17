import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  isStaffRole,
  verifySessionToken,
} from "@/lib/session-token";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect /admin portal strictly for authenticated internal staff
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      return NextResponse.redirect(new URL("/staff/login", request.url));
    }

    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);

    if (!session) {
      const loginUrl = new URL("/staff/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!isStaffRole(session.role)) {
      const homeUrl = new URL("/", request.url);
      homeUrl.searchParams.set("authError", "staff_only");
      return NextResponse.redirect(homeUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
