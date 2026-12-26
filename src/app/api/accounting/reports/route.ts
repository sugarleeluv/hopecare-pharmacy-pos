import { NextRequest, NextResponse } from "next/server";
import { computeFinancialReports } from "@/lib/accounting";
import { requireRoles } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId") || "all";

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
