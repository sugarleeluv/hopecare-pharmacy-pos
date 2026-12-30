import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";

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

    const [accounts, groupedLines] = await Promise.all([
      prisma.account.findMany({ orderBy: { code: "asc" } }),
      prisma.journalLine.groupBy({
        by: ["accountId"],
        where: {
          journalEntry: {
            ...(branchId ? { branchId } : {}),
            status: { in: ["POSTED", "REVERSED"] },
            date: { gte: start, lte: end },
          },
        },
        _sum: {
          debit: true,
          credit: true,
        },
      }),
    ]);

    const sumMap = new Map(
      groupedLines.map((g) => [
        g.accountId,
        {
          totalDebit: g._sum.debit ?? 0,
          totalCredit: g._sum.credit ?? 0,
        },
      ])
    );

    let sumTotalDebit = 0;
    let sumTotalCredit = 0;
    let sumEndingDebit = 0;
    let sumEndingCredit = 0;

    const rows = accounts.map((acc) => {
      const sums = sumMap.get(acc.id) ?? { totalDebit: 0, totalCredit: 0 };
      const net = sums.totalDebit - sums.totalCredit;
      const endingDebit = net > 0 ? net : 0;
      const endingCredit = net < 0 ? Math.abs(net) : 0;

      sumTotalDebit += sums.totalDebit;
      sumTotalCredit += sums.totalCredit;
      sumEndingDebit += endingDebit;
      sumEndingCredit += endingCredit;

      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        category: acc.category,
        normalBalance: acc.normalBalance,
        totalDebit: sums.totalDebit,
        totalCredit: sums.totalCredit,
        endingDebit,
        endingCredit,
      };
    });

    const mutationDiff = Math.abs(sumTotalDebit - sumTotalCredit);
    const endingDiff = Math.abs(sumEndingDebit - sumEndingCredit);
    const isBalanced = mutationDiff === 0 && endingDiff === 0;

    return NextResponse.json({
      filters: { startDate, endDate, branchId: branchId ?? "all" },
      rows,
      totals: {
        totalDebit: sumTotalDebit,
        totalCredit: sumTotalCredit,
        endingDebit: sumEndingDebit,
        endingCredit: sumEndingCredit,
        mutationDiff,
        endingDiff,
        isBalanced,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports/trial-balance error:", error);
    return NextResponse.json(
      { error: "Gagal memuat neraca saldo" },
      { status: 500 }
    );
  }
}
