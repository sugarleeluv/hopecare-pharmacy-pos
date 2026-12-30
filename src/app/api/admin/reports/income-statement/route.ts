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

    const accounts = await prisma.account.findMany();
    const accountById = new Map(accounts.map((a) => [a.id, a]));

    const grouped = await prisma.journalLine.groupBy({
      by: ["accountId"],
      where: {
        journalEntry: {
          ...(branchId ? { branchId } : {}),
          status: { in: ["POSTED", "REVERSED"] },
          date: { gte: start, lte: end },
        },
      },
      _sum: { debit: true, credit: true },
    });

    const netByCode = new Map<string, number>();
    for (const g of grouped) {
      const acc = accountById.get(g.accountId);
      if (!acc) continue;
      const d = g._sum.debit ?? 0;
      const c = g._sum.credit ?? 0;
      const signed = acc.normalBalance === "CREDIT" ? c - d : d - c;
      netByCode.set(acc.code, (netByCode.get(acc.code) ?? 0) + signed);
    }

    const salesRevenue = netByCode.get("4-101") ?? 0;
    const salesDiscount = netByCode.get("4-102") ?? 0;
    const salesReturn = netByCode.get("4-103") ?? 0;
    const otherIncome = netByCode.get("4-201") ?? 0;
    const netSales = salesRevenue - salesDiscount - salesReturn;

    const cogs = netByCode.get("5-101") ?? 0;
    const grossProfit = netSales - cogs;

    const operatingExpenses = (netByCode.get("5-201") ?? 0) + (netByCode.get("6-101") ?? 0);
    const cashVariance = netByCode.get("5-209") ?? 0;
    const totalExpenses = operatingExpenses + cashVariance;
    const netProfit = grossProfit + otherIncome - totalExpenses;

    const grossMarginPct = netSales > 0 ? Number(((grossProfit / netSales) * 100).toFixed(2)) : 0;
    const netMarginPct = netSales > 0 ? Number(((netProfit / netSales) * 100).toFixed(2)) : 0;

    return NextResponse.json({
      filters: { startDate, endDate, branchId: branchId ?? "all" },
      statement: {
        salesRevenue,
        salesDiscount,
        salesReturn,
        otherIncome,
        netSales,
        cogs,
        grossProfit,
        operatingExpenses,
        cashVariance,
        totalExpenses,
        netProfit,
        grossMarginPct,
        netMarginPct,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports/income-statement error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan laba rugi" },
      { status: 500 }
    );
  }
}
