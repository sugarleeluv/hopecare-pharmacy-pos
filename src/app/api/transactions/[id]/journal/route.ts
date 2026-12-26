import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: {
        salesReturns: { select: { id: true } },
      },
    });

    if (!transaction) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    const branchErr = assertBranchAccess(session, transaction.branchId);
    if (branchErr) return branchErr;

    const refIds = [
      transaction.id,
      transaction.invoiceNumber,
      ...transaction.salesReturns.map((r) => r.id),
    ];

    const entries = await prisma.journalEntry.findMany({
      where: {
        branchId: transaction.branchId,
        referenceId: { in: refIds },
      },
      include: {
        lines: {
          include: { account: true },
        },
      },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    });

    let totalDebit = 0;
    let totalCredit = 0;

    const mappedEntries = entries.map((e) => ({
      id: e.id,
      entryNumber: e.entryNumber,
      date: e.date,
      referenceType: e.referenceType,
      description: e.description,
      isCorrection: e.isCorrection,
      createdBy: e.createdBy,
      lines: e.lines.map((l) => {
        totalDebit += l.debit;
        totalCredit += l.credit;
        return {
          id: l.id,
          accountCode: l.account.code,
          accountName: l.account.name,
          account: {
            code: l.account.code,
            name: l.account.name,
            category: l.account.category,
          },
          debit: l.debit,
          credit: l.credit,
          memo: l.memo,
        };
      }),
    }));

    return NextResponse.json({
      invoiceNumber: transaction.invoiceNumber,
      entries: mappedEntries,
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
    });
  } catch (error) {
    console.error("GET /api/transactions/[id]/journal error:", error);
    return NextResponse.json(
      { error: "Gagal memuat jurnal transaksi" },
      { status: 500 }
    );
  }
}
