import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";

const VALID_REFERENCE_TYPES = new Set([
  "OPENING",
  "SALE",
  "RETURN",
  "RESTOCK",
  "VENDOR_REFUND",
  "SHIFT_VARIANCE",
  "EXPENSE",
  "CREDIT_PAYMENT",
  "CORRECTION",
]);

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      searchParams.get("branchId")
    );
    if (branchErr) return branchErr;

    const { start, end, startDate, endDate } = parseWibDateRange(
      searchParams.get("startDate"),
      searchParams.get("endDate")
    );

    const refTypeParam = searchParams.get("referenceType")?.trim().toUpperCase();
    const referenceType =
      refTypeParam && VALID_REFERENCE_TYPES.has(refTypeParam)
        ? refTypeParam
        : undefined;

    const entries = await prisma.journalEntry.findMany({
      where: {
        ...(branchId ? { branchId } : {}),
        ...(referenceType ? { referenceType } : {}),
        date: { gte: start, lte: end },
      },
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        lines: {
          include: {
            account: {
              select: {
                id: true,
                code: true,
                name: true,
                category: true,
                normalBalance: true,
              },
            },
          },
          orderBy: [{ debit: "desc" }, { id: "asc" }],
        },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });

    let totalDebit = 0;
    let totalCredit = 0;
    for (const entry of entries) {
      for (const line of entry.lines) {
        totalDebit += line.debit;
        totalCredit += line.credit;
      }
    }

    return NextResponse.json({
      filters: { startDate, endDate, branchId: branchId ?? "all", referenceType: referenceType ?? "ALL" },
      summary: {
        entryCount: entries.length,
        totalDebit,
        totalCredit,
        isBalanced: totalDebit === totalCredit,
      },
      entries,
    });
  } catch (error) {
    console.error("GET /api/admin/reports/general-journal error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan jurnal umum" },
      { status: 500 }
    );
  }
}
