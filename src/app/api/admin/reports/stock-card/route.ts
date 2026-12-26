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

    const products = await prisma.product.findMany({
      select: { id: true, sku: true, name: true, unit: true, category: true },
      orderBy: { name: "asc" },
    });

    const requestedProductId = searchParams.get("productId")?.trim();
    const selectedProduct =
      products.find((p) => p.id === requestedProductId) ?? products[0] ?? null;

    if (!selectedProduct) {
      return NextResponse.json({
        filters: { startDate, endDate, branchId: branchId ?? "all", productId: "" },
        products: [],
        product: null,
        openingQty: 0,
        closingQty: 0,
        totalIn: 0,
        totalOut: 0,
        rows: [],
      });
    }

    const scopeWhere = {
      productId: selectedProduct.id,
      ...(branchId ? { branchId } : {}),
    };

    const [priorMovements, movements] = await Promise.all([
      prisma.stockMovement.findMany({
        where: {
          ...scopeWhere,
          createdAt: { lt: start },
        },
        select: { qtyIn: true, qtyOut: true },
      }),
      prisma.stockMovement.findMany({
        where: {
          ...scopeWhere,
          createdAt: { gte: start, lte: end },
        },
        include: {
          branch: { select: { code: true, shortName: true } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      }),
    ]);

    let openingQty = 0;
    for (const pm of priorMovements) {
      openingQty += pm.qtyIn - pm.qtyOut;
    }

    let runningQty = openingQty;
    let totalIn = 0;
    let totalOut = 0;

    const rows = movements.map((m) => {
      totalIn += m.qtyIn;
      totalOut += m.qtyOut;
      runningQty += m.qtyIn - m.qtyOut;

      return {
        id: m.id,
        createdAt: m.createdAt,
        branchCode: m.branch.code,
        branchName: m.branch.shortName,
        type: m.type,
        qtyIn: m.qtyIn,
        qtyOut: m.qtyOut,
        unitCost: m.unitCost,
        balanceAfter: m.balanceAfter,
        runningQty,
        referenceId: m.referenceId,
        notes: m.notes,
      };
    });

    return NextResponse.json({
      filters: {
        startDate,
        endDate,
        branchId: branchId ?? "all",
        productId: selectedProduct.id,
      },
      products,
      product: selectedProduct,
      openingQty,
      closingQty: runningQty,
      totalIn,
      totalOut,
      rows,
    });
  } catch (error) {
    console.error("GET /api/admin/reports/stock-card error:", error);
    return NextResponse.json(
      { error: "Gagal memuat kartu stok produk" },
      { status: 500 }
    );
  }
}
