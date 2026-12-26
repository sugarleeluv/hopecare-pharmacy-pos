import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { resolveReportBranchScope } from "@/lib/reports";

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

    const branchWhere = branchId ? { branchId } : {};

    const [inventories, ledgerAgg] = await Promise.all([
      prisma.branchInventory.findMany({
        where: branchWhere,
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              unit: true,
              category: true,
              drugClassification: true,
            },
          },
        },
        orderBy: [{ branch: { code: "asc" } }, { product: { name: "asc" } }],
      }),
      prisma.journalLine.aggregate({
        where: {
          account: { code: "1-104" },
          journalEntry: branchWhere,
        },
        _sum: { debit: true, credit: true },
      }),
    ]);

    let totalQty = 0;
    let totalValuation = 0;
    let lowStockCount = 0;

    const rows = inventories.map((inv) => {
      const valuation = inv.stockQty * inv.buyPriceHpp;
      totalQty += inv.stockQty;
      totalValuation += valuation;
      if (inv.stockQty < inv.minStockAlert) lowStockCount += 1;

      return {
        id: inv.id,
        branchId: inv.branchId,
        branchCode: inv.branch.code,
        branchName: inv.branch.shortName,
        productId: inv.productId,
        sku: inv.product.sku,
        productName: inv.product.name,
        category: inv.product.category,
        unit: inv.product.unit,
        batchNo: inv.batchNo,
        expiryDate: inv.expiredDate,
        stockQty: inv.stockQty,
        minStockAlert: inv.minStockAlert,
        unitCost: inv.buyPriceHpp,
        sellPrice: inv.sellPrice,
        valuation,
        isLowStock: inv.stockQty < inv.minStockAlert,
      };
    });

    const ledgerInventoryBalance =
      (ledgerAgg._sum.debit ?? 0) - (ledgerAgg._sum.credit ?? 0);

    return NextResponse.json({
      filters: { branchId: branchId ?? "all" },
      summary: {
        totalSku: rows.length,
        totalQty,
        totalValuation,
        ledgerInventoryBalance,
        variance: totalValuation - ledgerInventoryBalance,
        lowStockCount,
      },
      rows,
    });
  } catch (error) {
    console.error("GET /api/admin/reports/stock-report error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan saldo & nilai persediaan" },
      { status: 500 }
    );
  }
}
