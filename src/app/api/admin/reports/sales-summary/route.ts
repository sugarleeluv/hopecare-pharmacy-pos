import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";

type PaymentBucket = "CASH" | "QRIS" | "TRANSFER" | "CREDIT";

function normalizePaymentBucket(method: string): PaymentBucket {
  const m = method.toUpperCase();
  if (m === "CASH" || m === "CASH_POS" || m === "CASH_COUNTER") return "CASH";
  if (m === "QRIS" || m === "QRIS_POS") return "QRIS";
  if (m === "CREDIT") return "CREDIT";
  return "TRANSFER";
}

function classifyProductGroup(drugClassification: string, category: string): string {
  const catLower = category.toLowerCase();
  if (
    catLower.includes("alat kesehatan") ||
    catLower.includes("suplemen") ||
    catLower.includes("vitamin")
  ) {
    return "Alat Kesehatan/Suplemen";
  }
  if (drugClassification === "keras") return "Obat Keras (Rx)";
  if (drugClassification === "bebas_terbatas") return "Bebas Terbatas";
  return "Obat Bebas";
}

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

    const branchWhere = branchId ? { branchId } : {};

    const [transactions, returns] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          ...branchWhere,
          createdAt: { gte: start, lte: end },
          status: { notIn: ["PENDING", "cancelled"] },
        },
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
          items: {
            include: {
              product: { select: { drugClassification: true, category: true } },
            },
          },
          salesReturns: {
            select: { returnNetAmount: true, cogsReversed: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.salesReturn.findMany({
        where: {
          ...branchWhere,
          createdAt: { gte: start, lte: end },
        },
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
        },
      }),
    ]);

    // 1. Per Cabang
    const branchMap = new Map<
      string,
      {
        branchId: string;
        branchCode: string;
        branchName: string;
        txCount: number;
        grossSales: number;
        discount: number;
        returns: number;
        netSales: number;
        netCogs: number;
        estimatedGrossProfit: number;
      }
    >();

    // 2. Per Kasir
    const cashierMap = new Map<
      string,
      {
        cashierName: string;
        txCount: number;
        grossSales: number;
        discount: number;
        netSales: number;
      }
    >();

    // 3. Per Metode Bayar
    const paymentMap = new Map<
      PaymentBucket,
      { paymentMethod: PaymentBucket; txCount: number; grossSales: number; netSales: number }
    >([
      ["CASH", { paymentMethod: "CASH", txCount: 0, grossSales: 0, netSales: 0 }],
      ["QRIS", { paymentMethod: "QRIS", txCount: 0, grossSales: 0, netSales: 0 }],
      ["TRANSFER", { paymentMethod: "TRANSFER", txCount: 0, grossSales: 0, netSales: 0 }],
      ["CREDIT", { paymentMethod: "CREDIT", txCount: 0, grossSales: 0, netSales: 0 }],
    ]);

    // 4. Per Golongan Obat
    const classOrder = [
      "Obat Bebas",
      "Bebas Terbatas",
      "Obat Keras (Rx)",
      "Alat Kesehatan/Suplemen",
    ];
    const classMap = new Map<
      string,
      {
        classification: string;
        qtySold: number;
        grossSales: number;
        cogs: number;
        estimatedGrossProfit: number;
      }
    >(
      classOrder.map((label) => [
        label,
        {
          classification: label,
          qtySold: 0,
          grossSales: 0,
          cogs: 0,
          estimatedGrossProfit: 0,
        },
      ])
    );

    for (const tx of transactions) {
      const txDiscount = tx.discountAmount || tx.discount || 0;
      const txNetBeforeReturn = Math.max(0, tx.subtotal - txDiscount);

      // Branch row
      const existingBranch = branchMap.get(tx.branchId) ?? {
        branchId: tx.branchId,
        branchCode: tx.branch.code,
        branchName: tx.branch.shortName,
        txCount: 0,
        grossSales: 0,
        discount: 0,
        returns: 0,
        netSales: 0,
        netCogs: 0,
        estimatedGrossProfit: 0,
      };
      existingBranch.txCount += 1;
      existingBranch.grossSales += tx.subtotal;
      existingBranch.discount += txDiscount;
      existingBranch.netCogs += tx.totalHpp;
      branchMap.set(tx.branchId, existingBranch);

      // Cashier row
      const cashierKey =
        tx.cashierName?.trim() ||
        (tx.channel === "web_online" ? "Pesanan Web Online" : "Kasir Umum");
      const existingCashier = cashierMap.get(cashierKey) ?? {
        cashierName: cashierKey,
        txCount: 0,
        grossSales: 0,
        discount: 0,
        netSales: 0,
      };
      existingCashier.txCount += 1;
      existingCashier.grossSales += tx.subtotal;
      existingCashier.discount += txDiscount;
      existingCashier.netSales += txNetBeforeReturn;
      cashierMap.set(cashierKey, existingCashier);

      // Payment method row
      const bucket = normalizePaymentBucket(tx.paymentMethod);
      const pmRow = paymentMap.get(bucket)!;
      pmRow.txCount += 1;
      pmRow.grossSales += tx.subtotal;
      pmRow.netSales += txNetBeforeReturn;

      // Classification rows from items
      for (const item of tx.items) {
        const group = classifyProductGroup(
          item.product.drugClassification,
          item.product.category
        );
        const clsRow = classMap.get(group)!;
        clsRow.qtySold += item.qty;
        clsRow.grossSales += item.lineTotalSales;
        clsRow.cogs += item.lineTotalHpp;
        clsRow.estimatedGrossProfit += item.lineTotalSales - item.lineTotalHpp;
      }
    }

    // Subtract returns recorded in the period per branch
    for (const ret of returns) {
      const existingBranch = branchMap.get(ret.branchId) ?? {
        branchId: ret.branchId,
        branchCode: ret.branch.code,
        branchName: ret.branch.shortName,
        txCount: 0,
        grossSales: 0,
        discount: 0,
        returns: 0,
        netSales: 0,
        netCogs: 0,
        estimatedGrossProfit: 0,
      };
      existingBranch.returns += ret.returnNetAmount;
      existingBranch.netCogs -= ret.cogsReversed;
      branchMap.set(ret.branchId, existingBranch);
    }

    const byBranch = Array.from(branchMap.values()).map((row) => {
      const netSales = row.grossSales - row.discount - row.returns;
      return {
        ...row,
        netSales,
        estimatedGrossProfit: netSales - row.netCogs,
      };
    });

    const byCashier = Array.from(cashierMap.values()).sort(
      (a, b) => b.netSales - a.netSales
    );
    const byPaymentMethod = Array.from(paymentMap.values());
    const byClassification = Array.from(classMap.values());

    const totals = byBranch.reduce(
      (acc, b) => ({
        txCount: acc.txCount + b.txCount,
        grossSales: acc.grossSales + b.grossSales,
        discount: acc.discount + b.discount,
        returns: acc.returns + b.returns,
        netSales: acc.netSales + b.netSales,
        estimatedGrossProfit: acc.estimatedGrossProfit + b.estimatedGrossProfit,
      }),
      {
        txCount: 0,
        grossSales: 0,
        discount: 0,
        returns: 0,
        netSales: 0,
        estimatedGrossProfit: 0,
      }
    );

    return NextResponse.json({
      filters: { startDate, endDate, branchId: branchId ?? "all" },
      totals,
      byBranch,
      byCashier,
      byPaymentMethod,
      byClassification,
    });
  } catch (error) {
    console.error("GET /api/admin/reports/sales-summary error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan ringkasan penjualan" },
      { status: 500 }
    );
  }
}
