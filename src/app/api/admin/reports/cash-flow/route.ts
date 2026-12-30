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

    const cashAccounts = await prisma.account.findMany({
      where: { code: { in: ["1-101", "1-102"] } },
      select: { id: true, code: true, name: true },
    });
    const cashAccountIds = cashAccounts.map((a) => a.id);

    if (cashAccountIds.length === 0) {
      return NextResponse.json({
        filters: { startDate, endDate, branchId: branchId ?? "all" },
        statement: {
          operatingItems: [],
          investingItems: [],
          financingItems: [],
          netOperatingCash: 0,
          netInvestingCash: 0,
          netFinancingCash: 0,
          netCashChange: 0,
          openingCash: 0,
          endingCash: 0,
        },
      });
    }

    const [priorAgg, periodLines] = await Promise.all([
      prisma.journalLine.aggregate({
        where: {
          accountId: { in: cashAccountIds },
          journalEntry: {
            ...(branchId ? { branchId } : {}),
            status: { in: ["POSTED", "REVERSED"] },
            date: { lt: start },
          },
        },
        _sum: { debit: true, credit: true },
      }),
      prisma.journalLine.findMany({
        where: {
          accountId: { in: cashAccountIds },
          journalEntry: {
            ...(branchId ? { branchId } : {}),
            status: { in: ["POSTED", "REVERSED"] },
            date: { gte: start, lte: end },
          },
        },
        include: {
          journalEntry: {
            select: { referenceType: true },
          },
        },
      }),
    ]);

    let openingCash =
      (priorAgg._sum.debit ?? 0) - (priorAgg._sum.credit ?? 0);

    const bucketTotals = new Map<string, number>();

    for (const line of periodLines) {
      const net = line.debit - line.credit;
      const refType = line.journalEntry.referenceType;
      if (refType === "OPENING") {
        openingCash += net;
        continue;
      }
      bucketTotals.set(refType, (bucketTotals.get(refType) ?? 0) + net);
    }

    const operatingItems = [
      {
        label: "Penerimaan Penjualan Tunai & QRIS",
        amount: bucketTotals.get("SALE") ?? 0,
      },
      {
        label: "Pelunasan Piutang Pelanggan / Instansi",
        amount: bucketTotals.get("CREDIT_PAYMENT") ?? 0,
      },
      {
        label: "Pembelian Stok Obat (Restock PBF)",
        amount: bucketTotals.get("RESTOCK") ?? 0,
      },
      {
        label: "Pengembalian Dana Retur Pembelian Vendor",
        amount: bucketTotals.get("VENDOR_REFUND") ?? 0,
      },
      {
        label: "Pembayaran Beban Operasional Toko",
        amount: bucketTotals.get("EXPENSE") ?? 0,
      },
      {
        label: "Pengembalian Dana Retur Penjualan",
        amount: bucketTotals.get("RETURN") ?? 0,
      },
      {
        label: "Selisih / Penyesuaian Kas Shift",
        amount: bucketTotals.get("SHIFT_VARIANCE") ?? 0,
      },
      {
        label: "Koreksi Kas Periode",
        amount: bucketTotals.get("CORRECTION") ?? 0,
      },
    ];

    const investingItems = [
      { label: "Pembelian Aset Tetap & Peralatan", amount: 0 },
      { label: "Aktivitas Investasi Lainnya", amount: 0 },
    ];

    const financingItems = [
      { label: "Setoran Modal / Pendanaan Pemilik", amount: 0 },
      { label: "Pembayaran Kewajiban Jangka Panjang", amount: 0 },
    ];

    const netOperatingCash = operatingItems.reduce((s, r) => s + r.amount, 0);
    const netInvestingCash = investingItems.reduce((s, r) => s + r.amount, 0);
    const netFinancingCash = financingItems.reduce((s, r) => s + r.amount, 0);
    const netCashChange = netOperatingCash + netInvestingCash + netFinancingCash;
    const endingCash = openingCash + netCashChange;

    return NextResponse.json({
      filters: { startDate, endDate, branchId: branchId ?? "all" },
      statement: {
        operatingItems,
        investingItems,
        financingItems,
        netOperatingCash,
        netInvestingCash,
        netFinancingCash,
        netCashChange,
        openingCash,
        endingCash,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports/cash-flow error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan arus kas" },
      { status: 500 }
    );
  }
}
