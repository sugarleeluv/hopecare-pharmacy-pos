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
            status: { in: ["POSTED", "REVERSED"] },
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

      if (acc.category === "ASET" || acc.category === "ASSET") {
        assets.push({ code: acc.code, name: acc.name, balance: s.debit - s.credit });
      } else if (acc.category === "KEWAJIBAN" || acc.category === "LIABILITY") {
        liabilities.push({ code: acc.code, name: acc.name, balance: s.credit - s.debit });
      } else if (acc.category === "EKUITAS" || acc.category === "EQUITY") {
        // Contra equity (e.g. 3-102 Prive) yields negative balance in credit - debit and subtracts cleanly
        equityAccounts.push({ code: acc.code, name: acc.name, balance: s.credit - s.debit });
      } else if (acc.category === "PENDAPATAN" || acc.category === "REVENUE") {
        // Contra-revenue (4-102, 4-103) yields negative in credit - debit and subtracts automatically
        cumulativeRevenue += s.credit - s.debit;
      } else if (acc.category === "COGS" || acc.code === "5-101") {
        cumulativeCogs += s.debit - s.credit;
      } else if (acc.category === "BEBAN" || acc.category === "EXPENSE") {
        cumulativeExpense += s.debit - s.credit;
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
