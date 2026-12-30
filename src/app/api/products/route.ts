import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonArray } from "@/lib/format";

const BRANCH_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  address: true,
  city: true,
  phone: true,
  whatsapp: true,
  operationalHours: true,
  mapsUrl: true,
  mapsEmbedUrl: true,
  siaNumber: true,
  pharmacistName: true,
  sipaNumber: true,
  openTime: true,
  closeTime: true,
  isCurrentlyOpen: true,
} as const;

const INVENTORY_SELECT = {
  id: true,
  batchNo: true,
  expiredDate: true,
  stockQty: true,
  minStockAlert: true,
  sellPrice: true,
  product: {
    select: {
      id: true,
      sku: true,
      name: true,
      brand: true,
      unit: true,
      category: true,
      drugClassification: true,
      activeIngredient: true,
      indication: true,
      symptomTags: true,
      imageUrl: true,
    },
  },
} as const;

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
    let inventories = null;

    if (branchIdParam) {
      // Avoid sequential DB waterfall when branchId is already known
      [branch, inventories] = await Promise.all([
        prisma.branch.findUnique({
          where: { id: branchIdParam },
          select: BRANCH_SELECT,
        }),
        prisma.branchInventory.findMany({
          where: { branchId: branchIdParam },
          select: INVENTORY_SELECT,
          orderBy: { product: { sku: "asc" } },
        }),
      ]);
    } else if (branchCodeParam) {
      branch = await prisma.branch.findUnique({
        where: { code: branchCodeParam.toUpperCase() },
        select: BRANCH_SELECT,
      });
    } else {
      branch = await prisma.branch.findFirst({
        select: BRANCH_SELECT,
        orderBy: { createdAt: "asc" },
      });
    }

    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    if (!inventories) {
      inventories = await prisma.branchInventory.findMany({
        where: { branchId: branch.id },
        select: INVENTORY_SELECT,
        orderBy: { product: { sku: "asc" } },
      });
    }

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

    return NextResponse.json(
      {
        branch,
        total: mapped.length,
        products: mapped,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=5, stale-while-revalidate=30",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { error: "Gagal memuat katalog produk cabang" },
      { status: 500 }
    );
  }
}
