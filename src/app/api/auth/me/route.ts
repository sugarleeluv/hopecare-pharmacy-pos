import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const portalParam = request.nextUrl.searchParams.get("portal");
    const portal =
      portalParam === "staff"
        ? "staff"
        : portalParam === "customer"
        ? "customer"
        : undefined;
    const user = await getAuthenticatedUser(portal);
    return NextResponse.json({ user });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ user: null });
  }
}
