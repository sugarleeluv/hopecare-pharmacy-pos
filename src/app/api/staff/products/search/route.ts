import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "pharmacist",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    let branchId = requestedBranchId || session.branchId || "";
    if (session.role === "pharmacist") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun apoteker belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      if (requestedBranchId) {
        const branchErr = assertBranchAccess(session, requestedBranchId);
        if (branchErr) return branchErr;
      }
      branchId = session.branchId;
    }

    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      branchId = firstBranch?.id ?? "";
    }

    if (!branchId) {
      return NextResponse.json({ products: [] });
    }

    const inventories = await prisma.branchInventory.findMany({
      where: { branchId },
      include: { product: true },
      orderBy: [{ stockQty: "desc" }, { product: { name: "asc" } }],
    });

    const filtered = inventories
      .map((inv) => ({
        productId: inv.product.id,
        sku: inv.product.sku,
        name: inv.product.name,
        brand: inv.product.brand,
        unit: inv.product.unit,
        category: inv.product.category,
        drugClassification: inv.product.drugClassification as
          | "bebas"
          | "bebas_terbatas"
          | "keras",
        activeIngredient: inv.product.activeIngredient ?? null,
        imageUrl: inv.product.imageUrl ?? null,
        sellPrice: inv.sellPrice,
        stockQty: inv.stockQty,
      }))
      .filter((item) => {
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.activeIngredient?.toLowerCase().includes(q) ?? false)
        );
      });

    return NextResponse.json({ branchId, products: filtered });
  } catch (error) {
    console.error("GET /api/staff/products/search error:", error);
    return NextResponse.json(
      { error: "Gagal mencari produk cabang" },
      { status: 500 }
    );
  }
}
