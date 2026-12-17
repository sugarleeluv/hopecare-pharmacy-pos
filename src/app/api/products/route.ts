import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/format";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const branchIdParam = searchParams.get("branchId");
    const branchCodeParam = searchParams.get("branchCode");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const classification = (searchParams.get("classification") || "all").trim();
    const category = (searchParams.get("category") || "all").trim();
    const symptom = (searchParams.get("symptom") || "").trim().toLowerCase();

    let branch = null;
    if (branchIdParam) {
      branch = await prisma.branch.findUnique({ where: { id: branchIdParam } });
    } else if (branchCodeParam) {
      branch = await prisma.branch.findUnique({ where: { code: branchCodeParam.toUpperCase() } });
    } else {
      branch = await prisma.branch.findFirst({ orderBy: { createdAt: "asc" } });
    }

    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const inventories = await prisma.branchInventory.findMany({
      where: { branchId: branch.id },
      include: { product: true },
      orderBy: { product: { sku: "asc" } },
    });

    const mapped = inventories
      .map((inv) => {
        const symptomTags = parseJsonArray<string>(inv.product.symptomTags);
        return {
          id: inv.product.id,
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
          indication: inv.product.indication,
          symptomTags,
          imageUrl: inv.product.imageUrl,
          inventoryId: inv.id,
          batchNo: inv.batchNo,
          expiredDate: inv.expiredDate,
          stockQty: inv.stockQty,
          minStockAlert: inv.minStockAlert,
          sellPrice: inv.sellPrice,
          isLowStock: inv.stockQty < inv.minStockAlert,
        };
      })
      .filter((item) => {
        const matchClass =
          classification === "all" || item.drugClassification === classification;
        const matchCategory = category === "all" || item.category === category;
        const matchQuery =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.indication.toLowerCase().includes(q) ||
          item.symptomTags.some((t) => t.toLowerCase().includes(q));
        const matchSymptom =
          !symptom ||
          item.symptomTags.some((t) => t.toLowerCase().includes(symptom)) ||
          item.category.toLowerCase().includes(symptom);

        return matchClass && matchCategory && matchQuery && matchSymptom;
      });

    return NextResponse.json({
      branch,
      total: mapped.length,
      products: mapped,
    });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { error: "Gagal memuat katalog produk cabang" },
      { status: 500 }
    );
  }
}
