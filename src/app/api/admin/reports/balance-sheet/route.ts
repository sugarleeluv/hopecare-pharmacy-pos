import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibAsOfDate, resolveReportBranchScope } from "@/lib/reports";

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

    const { asOf, asOfDate } = parseWibAsOfDate(searchParams.get("asOfDate"));

    const [accounts, grouped] = await Promise.all([
      prisma.account.findMany({ orderBy: { code: "asc" } }),
      prisma.journalLine.groupBy({
        by: ["accountId"],
        where: {
          journalEntry: {
            ...(branchId ? { branchId } : {}),
            date: { lte: asOf },
          },
        },
        _sum: { debit: true, credit: true },
      }),
    ]);

    const sumByAccountId = new Map(
      grouped.map((g) => [
        g.accountId,
        { debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 },
      ])
    );

    const assets: Array<{ code: string; name: string; balance: number }> = [];
    const liabilities: Array<{ code: string; name: string; balance: number }> = [];
    const equityAccounts: Array<{ code: string; name: string; balance: number }> = [];

    let cumulativeRevenue = 0;
    let cumulativeCogs = 0;
    let cumulativeExpense = 0;

    for (const acc of accounts) {
      const s = sumByAccountId.get(acc.id) ?? { debit: 0, credit: 0 };
      const normalAmt =
        acc.normalBalance === "DEBIT" ? s.debit - s.credit : s.credit - s.debit;

      if (acc.category === "ASSET") {
        assets.push({ code: acc.code, name: acc.name, balance: s.debit - s.credit });
      } else if (acc.category === "LIABILITY") {
        liabilities.push({ code: acc.code, name: acc.name, balance: s.credit - s.debit });
      } else if (acc.category === "EQUITY") {
        equityAccounts.push({ code: acc.code, name: acc.name, balance: s.credit - s.debit });
      } else if (acc.category === "REVENUE") {
        // Note: 4-102 and 4-103 are contra-revenue (DEBIT normal) so s.credit - s.debit automatically subtracts them
        cumulativeRevenue += s.credit - s.debit;
      } else if (acc.category === "COGS") {
        cumulativeCogs += normalAmt;
      } else if (acc.category === "EXPENSE") {
        cumulativeExpense += normalAmt;
      }
    }

    const currentPeriodEarnings = cumulativeRevenue - cumulativeCogs - cumulativeExpense;
    const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = liabilities.reduce((sum, l) => sum + l.balance, 0);
    const ownerCapitalTotal = equityAccounts.reduce((sum, e) => sum + e.balance, 0);
    const totalEquity = ownerCapitalTotal + currentPeriodEarnings;
    const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
    const difference = totalAssets - totalLiabilitiesAndEquity;

    return NextResponse.json({
      filters: { asOfDate, branchId: branchId ?? "all" },
      assets,
      liabilities,
      equityAccounts,
      currentPeriodEarnings,
      totals: {
        totalAssets,
        totalLiabilities,
        totalEquity,
        totalLiabilitiesAndEquity,
        difference,
        isBalanced: difference === 0,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports/balance-sheet error:", error);
    return NextResponse.json(
      { error: "Gagal memuat neraca (balance sheet)" },
      { status: 500 }
    );
  }
}
