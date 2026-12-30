import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

function getAgingBucket(referenceDate: Date): {
  daysElapsed: number;
  bucket: "0-30 hari" | "31-60 hari" | ">60 hari";
} {
  const diffMs = Math.max(0, Date.now() - referenceDate.getTime());
  const daysElapsed = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (daysElapsed <= 30) return { daysElapsed, bucket: "0-30 hari" };
  if (daysElapsed <= 60) return { daysElapsed, bucket: "31-60 hari" };
  return { daysElapsed, bucket: ">60 hari" };
}

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");
    const statusFilter = searchParams.get("status");

    const branchId =
      session.role === "cashier_admin"
        ? session.branchId
        : requestedBranchId && requestedBranchId !== "all"
        ? requestedBranchId
        : undefined;

    if (branchId) {
      const branchErr = assertBranchAccess(session, branchId);
      if (branchErr) return branchErr;
    }

    const where: Record<string, unknown> = {};
    if (branchId) where.branchId = branchId;
    if (statusFilter && statusFilter !== "all") where.status = statusFilter;

    const receivables = await prisma.receivable.findMany({
      where,
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        transaction: {
          select: { id: true, invoiceNumber: true, createdAt: true },
        },
        payments: {
          orderBy: { paidAt: "desc" },
        },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    });

    const mapped = receivables.map((rec) => {
      const { daysElapsed, bucket } = getAgingBucket(rec.transaction.createdAt);
      const remainingAmount = Math.max(0, rec.totalAmount - rec.paidAmount);
      return {
        ...rec,
        remainingAmount,
        daysElapsed,
        agingBucket: bucket,
      };
    });

    return NextResponse.json({ receivables: mapped });
  } catch (error) {
    console.error("GET /api/admin/receivables error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar piutang usaha" },
      { status: 500 }
    );
  }
}
