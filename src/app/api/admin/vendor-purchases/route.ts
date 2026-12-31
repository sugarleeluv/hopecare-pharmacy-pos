import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const requestedBranchId = request.nextUrl.searchParams.get("branchId");
    const where: Record<string, unknown> = {};

    if (session.role === "cashier_admin") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun staf belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      if (
        requestedBranchId &&
        requestedBranchId !== "all" &&
        requestedBranchId !== session.branchId
      ) {
        const err = assertBranchAccess(session, requestedBranchId);
        if (err) return err;
      }
      where.branchId = session.branchId;
    } else if (requestedBranchId && requestedBranchId !== "all") {
      where.branchId = requestedBranchId;
    }

    const purchases = await prisma.vendorPurchase.findMany({
      where,
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        product: { select: { id: true, sku: true, name: true, unit: true } },
        partner: { select: { id: true, code: true, name: true } },
        refunds: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ purchases });
  } catch (error) {
    console.error("GET /api/admin/vendor-purchases error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pembelian vendor." },
      { status: 500 }
    );
  }
}
