import { prisma } from "@/lib/prisma";

export interface ChatRecommendedProductSnap {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  category: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  imageUrl: string | null;
  sellPrice: number;
  stockQty: number;
}

export interface ChatRecommendationItemDTO {
  id: string;
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  category: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  imageUrl: string | null;
  snapshotName: string;
  snapshotPrice: number;
  sellPrice: number;
  stockQty: number;
  qty: number;
  note: string | null;
}

interface RawRecommendationItem {
  id: string;
  productId: string;
  snapshotName: string;
  snapshotPrice: number;
  qty: number;
  note: string | null;
  product?: {
    id: string;
    sku: string;
    name: string;
    brand: string;
    unit: string;
    category: string;
    drugClassification: string;
    imageUrl: string | null;
  } | null;
}

interface RawConsultationMessage {
  id: string;
  consultationId: string;
  sender: string;
  messageType?: string;
  content: string;
  recommendedProductId: string | null;
  isRxApproved: boolean;
  signaNote: string | null;
  attachmentUrl: string | null;
  createdAt: Date | string;
  recommendationItems?: RawRecommendationItem[];
}

export async function hydrateMessagesForBranch<T extends RawConsultationMessage>(
  branchId: string,
  messages: T[]
) {
  const productIds = new Set<string>();
  for (const m of messages) {
    if (m.recommendedProductId) productIds.add(m.recommendedProductId);
    for (const item of m.recommendationItems ?? []) {
      productIds.add(item.productId);
    }
  }

  const inventories =
    productIds.size > 0
      ? await prisma.branchInventory.findMany({
          where: {
            branchId,
            productId: { in: Array.from(productIds) },
          },
          include: { product: true },
        })
      : [];

  const invMap = new Map(inventories.map((inv) => [inv.productId, inv]));

  return messages.map((m) => {
    const inv = m.recommendedProductId ? invMap.get(m.recommendedProductId) : undefined;
    const recItems: ChatRecommendationItemDTO[] = (m.recommendationItems ?? []).map(
      (item) => {
        const itemInv = invMap.get(item.productId);
        const p = itemInv?.product ?? item.product;
        return {
          id: item.id,
          productId: item.productId,
          sku: p?.sku ?? "",
          name: p?.name ?? item.snapshotName,
          brand: p?.brand ?? "",
          unit: p?.unit ?? "Pcs",
          category: p?.category ?? "Produk Apotek",
          drugClassification: ((p?.drugClassification as
            | "bebas"
            | "bebas_terbatas"
            | "keras") ?? "bebas"),
          imageUrl: p?.imageUrl ?? null,
          snapshotName: item.snapshotName,
          snapshotPrice: item.snapshotPrice,
          sellPrice: itemInv?.sellPrice ?? item.snapshotPrice,
          stockQty: itemInv?.stockQty ?? 0,
          qty: item.qty,
          note: item.note ?? null,
        };
      }
    );

    const recommendedProduct: ChatRecommendedProductSnap | null = inv
      ? {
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
          imageUrl: inv.product.imageUrl ?? null,
          sellPrice: inv.sellPrice,
          stockQty: inv.stockQty,
        }
      : null;

    return {
      ...m,
      messageType: m.messageType ?? (recItems.length > 0 ? "PRODUCT_RECOMMENDATION" : "TEXT"),
      recommendedProduct,
      recommendationItems: recItems,
    };
  });
}
