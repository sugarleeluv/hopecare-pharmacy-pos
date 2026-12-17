import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const branchIdParam = searchParams.get("branchId");

    const targetProduct = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        sku: true,
        name: true,
        activeIngredient: true,
      },
    });

    if (!targetProduct) {
      return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
    }

    if (!targetProduct.activeIngredient || !targetProduct.activeIngredient.trim()) {
      return NextResponse.json({
        product: targetProduct,
        alternatives: [],
      });
    }

    let branchId = branchIdParam;
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      branchId = firstBranch?.id ?? null;
    }

    if (!branchId) {
      return NextResponse.json({ product: targetProduct, alternatives: [] });
    }

    const [targetInv, candidateInventories] = await Promise.all([
      prisma.branchInventory.findUnique({
        where: { branchId_productId: { branchId, productId: targetProduct.id } },
        select: { sellPrice: true },
      }),
      prisma.branchInventory.findMany({
        where: {
          branchId,
          productId: { not: targetProduct.id },
          stockQty: { gt: 0 },
          product: {
            activeIngredient: {
              equals: targetProduct.activeIngredient.trim(),
              mode: "insensitive",
            },
          },
        },
        include: { product: true },
        orderBy: { sellPrice: "asc" },
      }),
    ]);

    const basePrice = targetInv?.sellPrice ?? 0;

    const alternatives = candidateInventories.map((inv) => ({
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
      activeIngredient: inv.product.activeIngredient,
      imageUrl: inv.product.imageUrl,
      inventoryId: inv.id,
      batchNo: inv.batchNo,
      expiredDate: inv.expiredDate,
      stockQty: inv.stockQty,
      sellPrice: inv.sellPrice,
      priceDiff: basePrice > 0 ? inv.sellPrice - basePrice : 0,
    }));

    return NextResponse.json({
      product: { ...targetProduct, sellPrice: basePrice },
      alternatives,
    });
  } catch (error) {
    console.error("GET /api/products/[id]/alternatives error:", error);
    return NextResponse.json(
      { error: "Gagal mencari obat pengganti dengan zat aktif sama" },
      { status: 500 }
    );
  }
}
