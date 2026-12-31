import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "pharmacist",
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    // Branch staff (pharmacist, cashier_admin) are restricted to their assigned branch
    let effectiveBranchId = requestedBranchId;
    if (session.role !== "super_admin" && session.role !== "accounting_staff") {
      effectiveBranchId = session.branchId;
    }

    const canViewHpp =
      session.role === "super_admin" || session.role === "accounting_staff";

    const where =
      effectiveBranchId && effectiveBranchId !== "all"
        ? { branchId: effectiveBranchId }
        : {};

    const inventories = await prisma.branchInventory.findMany({
      where,
      select: {
        id: true,
        branchId: true,
        productId: true,
        batchNo: true,
        expiredDate: true,
        stockQty: true,
        minStockAlert: true,
        buyPriceHpp: true,
        sellPrice: true,
        product: {
          select: {
            sku: true,
            name: true,
            brand: true,
            unit: true,
            category: true,
            drugClassification: true,
            imageUrl: true,
          },
        },
        branch: { select: { id: true, code: true, shortName: true } },
      },
      orderBy: [{ branch: { code: "asc" } }, { product: { sku: "asc" } }],
    });

    const filtered = inventories.filter((inv) => {
      if (!q) return true;
      return (
        inv.product.name.toLowerCase().includes(q) ||
        inv.product.sku.toLowerCase().includes(q) ||
        inv.product.brand.toLowerCase().includes(q) ||
        inv.batchNo.toLowerCase().includes(q)
      );
    });

    const totalValuation = filtered.reduce(
      (sum, i) => sum + i.stockQty * i.buyPriceHpp,
      0
    );
    const lowStockCount = filtered.filter((i) => i.stockQty < i.minStockAlert).length;

    return NextResponse.json({
      kpi: {
        totalValuation: canViewHpp ? totalValuation : null,
        totalSku: filtered.length,
        lowStockCount,
      },
      inventories: filtered.map((inv) => ({
        id: inv.id,
        branchId: inv.branchId,
        branchCode: inv.branch.code,
        branchShortName: inv.branch.shortName,
        productId: inv.productId,
        sku: inv.product.sku,
        name: inv.product.name,
        brand: inv.product.brand,
        unit: inv.product.unit,
        category: inv.product.category,
        drugClassification: inv.product.drugClassification,
        imageUrl: inv.product.imageUrl ?? null,
        batchNo: inv.batchNo,
        expiredDate: inv.expiredDate,
        stockQty: inv.stockQty,
        minStockAlert: inv.minStockAlert,
        buyPriceHpp: canViewHpp ? inv.buyPriceHpp : null,
        sellPrice: inv.sellPrice,
        valuation: canViewHpp ? inv.stockQty * inv.buyPriceHpp : null,
        isLowStock: inv.stockQty < inv.minStockAlert,
      })),
    });
  } catch (error) {
    console.error("GET /api/inventories error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data inventori cabang" },
      { status: 500 }
    );
  }
}
