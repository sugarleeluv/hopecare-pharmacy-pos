import { prisma } from "./prisma";
import { parseJsonArray } from "./format";

export interface ChatbotReplyResult {
  replyText: string;
  recommendedProducts: Array<{
    productId: string;
    sku: string;
    name: string;
    brand: string;
    unit: string;
    sellPrice: number;
    stockQty: number;
    drugClassification: string;
  }>;
  suggestHandover: boolean;
}

export async function generateChatbotResponse(
  branchId: string,
  userMessage: string
): Promise<ChatbotReplyResult> {
  const q = userMessage.toLowerCase().trim();

  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  const branchShort = branch?.shortName ?? "Cabang Aktif";
  const openHours = branch ? `${branch.openTime} - ${branch.closeTime} WIB` : "08:00 - 21:00 WIB";

  // 1. Store operational hours inquiry
  if (
    q.includes("jam buka") ||
    q.includes("jam operasional") ||
    q.includes("buka jam") ||
    q.includes("tutup") ||
    q.includes("jadwal")
  ) {
    const statusLabel = branch?.isCurrentlyOpen
      ? "SAAT INI BUKA — Kurir Instan, Click & Collect, dan Live Apoteker aktif."
      : `SAAT INI TUTUP — Anda tetap bisa melakukan checkout sebagai Scheduled Order (diproses besok pukul ${branch?.openTime ?? "08:00"} WIB).`;
    return {
      replyText: `Jam operasional reguler HopeCare ${branchShort} adalah setiap hari pukul ${openHours}. Status cabang: ${statusLabel}`,
      recommendedProducts: [],
      suggestHandover: false,
    };
  }

  // 2. Prescription / Hard drug detection -> guide to Layer 2 Pharmacist
  const rxKeywords = [
    "resep",
    "antibiotik",
    "amoxicillin",
    "metformin",
    "amlodipine",
    "simvastatin",
    "hipertensi",
    "darah tinggi",
    "diabetes",
    "gula darah",
    "kolesterol",
    "radang tenggorokan",
    "hamil",
    "menyusui",
    "interaksi obat",
  ];
  if (rxKeywords.some((kw) => q.includes(kw))) {
    return {
      replyText: `Keluhan atau obat yang Anda sebutkan memerlukan penelaahan klinis oleh Apoteker berlisensi (SIPA) atau verifikasi resep dokter resmi. Klik tombol "Tanya Apoteker Sekarang" atau unggah foto resep Anda agar ${branch?.pharmacistName ?? "Apoteker PJ kami"} di ${branchShort} segera membantu.`,
      recommendedProducts: [],
      suggestHandover: true,
    };
  }

  // 3. Query in-stock OTC (bebas / bebas_terbatas) medicines in this branch
  const inventories = await prisma.branchInventory.findMany({
    where: {
      branchId,
      stockQty: { gt: 0 },
      product: {
        drugClassification: { in: ["bebas", "bebas_terbatas"] },
      },
    },
    include: { product: true },
  });

  // Tokenize query & match symptom tags / names / indications
  const queryWords = q
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = inventories
    .map((inv) => {
      const tags = parseJsonArray<string>(inv.product.symptomTags).map((t) => t.toLowerCase());
      const nameLower = inv.product.name.toLowerCase();
      const catLower = inv.product.category.toLowerCase();
      let score = 0;

      for (const tag of tags) {
        if (q.includes(tag)) score += 5;
        else if (queryWords.some((w) => tag.includes(w) || w.includes(tag))) score += 3;
      }
      for (const w of queryWords) {
        if (nameLower.includes(w)) score += 4;
        if (catLower.includes(w)) score += 2;
      }

      return { inv, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  if (scored.length > 0) {
    let advice =
      "Berikut rekomendasi obat bebas resmi BPOM yang tersedia real-time di cabang terpilih:";
    if (q.includes("demam") || q.includes("pusing") || q.includes("panas") || q.includes("nyeri")) {
      advice =
        "Untuk keluhan demam/nyeri, pastikan istirahat cukup, perbanyak minum air putih (>2L/hari), dan kompres hangat. Berikut rekomendasi obat bebas yang tersedia di cabang ini:";
    } else if (q.includes("batuk") || q.includes("flu") || q.includes("pilek") || q.includes("alergi")) {
      advice =
        "Untuk keluhan batuk, flu, atau alergi, perbanyak minum air hangat dan hindari udara dingin/debu. Berikut pilihan sediaan yang tersedia di cabang ini:";
    } else if (q.includes("maag") || q.includes("lambung") || q.includes("perih") || q.includes("mual") || q.includes("diare")) {
      advice =
        "Untuk keluhan lambung/pencernaan, hindari makanan pedas, asam, dan kafein serta makan teratur dalam porsi kecil. Berikut sediaan yang siap dipesan dari cabang ini:";
    } else if (q.includes("vitamin") || q.includes("imun") || q.includes("lemas") || q.includes("suplemen")) {
      advice =
        "Untuk menjaga daya tahan tubuh & pemulihan stamina, pastikan tidur cukup 7-8 jam dan konsumsi suplemen sesudah makan. Berikut pilihan yang tersedia di cabang ini:";
    }

    return {
      replyText: advice,
      recommendedProducts: scored.map(({ inv }) => ({
        productId: inv.product.id,
        sku: inv.product.sku,
        name: inv.product.name,
        brand: inv.product.brand,
        unit: inv.product.unit,
        sellPrice: inv.sellPrice,
        stockQty: inv.stockQty,
        drugClassification: inv.product.drugClassification,
      })),
      suggestHandover: false,
    };
  }

  return {
    replyText: `Terima kasih telah menghubungi HopeCare ${branchShort}. Untuk keluhan "${userMessage}", saya sarankan berkonsultasi langsung dengan ${branch?.pharmacistName ?? "Apoteker kami"} agar mendapat rekomendasi dosis yang paling aman. Anda juga dapat memilih topik cepat seperti Demam & Pusing, Batuk & Flu, Maag/Lambung, atau Vitamin.`,
    recommendedProducts: [],
    suggestHandover: true,
  };
}
