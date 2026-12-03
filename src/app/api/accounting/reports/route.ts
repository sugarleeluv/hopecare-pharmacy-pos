import { NextRequest, NextResponse } from "next/server";
import { computeFinancialReports } from "@/lib/accounting";
import { requireRoles } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    let branchId = searchParams.get("branchId") || "all";

    // Cashier Admin can ONLY view their own branch's accounting (no consolidated / other branches)
    if (session.role === "cashier_admin") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun kasir belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      if (branchId === "all" || branchId !== session.branchId) {
        branchId = session.branchId;
      }
    }

    const report = await computeFinancialReports(branchId);
    return NextResponse.json(report);
  } catch (error) {
    console.error("GET /api/accounting/reports error:", error);
    return NextResponse.json(
      { error: "Gagal menyusun laporan akuntansi perpetual" },
      { status: 500 }
    );
  }
}
