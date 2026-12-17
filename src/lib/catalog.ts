import type { CatalogProductDTO } from "@/types/hopecare";

export const SYMPTOM_FILTERS = [
  { key: "demam", label: "Demam & Nyeri" },
  { key: "batuk", label: "Batuk & Flu" },
  { key: "maag", label: "Maag & Pencernaan" },
  { key: "alergi", label: "Alergi" },
  { key: "vitamin", label: "Vitamin & Imun" },
  { key: "hipertensi", label: "Hipertensi" },
] as const;

export const CLASSIFICATION_FILTERS = [
  {
    key: "bebas",
    label: "Obat Bebas",
    dotClass: "bg-[#06D6A0] border border-[#047857]",
    glyph: null,
  },
  {
    key: "bebas_terbatas",
    label: "Bebas Terbatas",
    dotClass: "bg-[#0077B6] border border-[#005F94]",
    glyph: null,
  },
  {
    key: "keras",
    label: "Obat Keras (Rx)",
    dotClass: "bg-[#B91C1C] text-white",
    glyph: "K",
  },
] as const;

export type DrugClassificationKey = (typeof CLASSIFICATION_FILTERS)[number]["key"];

export function matchesSymptomFilter(
  item: CatalogProductDTO,
  symptomKey: string
): boolean {
  const tags = item.symptomTags.map((t) => t.toLowerCase());
  const nameLower = item.name.toLowerCase();
  const catLower = item.category.toLowerCase();

  switch (symptomKey) {
    case "demam": {
      const isEyeDrop =
        catLower === "kesehatan mata" || nameLower.includes("tetes mata");
      if (isEyeDrop) return false;
      const feverKeywords = [
        "demam",
        "nyeri",
        "sakit kepala",
        "panas",
        "pegal",
        "sakit gigi",
        "termometer",
      ];
      return (
        item.category === "Demam & Nyeri" ||
        tags.some((t) => feverKeywords.some((kw) => t.includes(kw)))
      );
    }
    case "batuk":
      return (
        item.category === "Batuk & Flu" ||
        tags.some((t) =>
          ["batuk", "flu", "pilek", "dahak", "hidung tersumbat", "tenggorokan"].some(
            (kw) => t.includes(kw)
          )
        )
      );
    case "maag":
      return (
        item.category === "Lambung & Pencernaan" ||
        tags.some((t) =>
          ["maag", "lambung", "asam lambung", "kembung", "mual", "diare", "gerd"].some(
            (kw) => t.includes(kw)
          )
        )
      );
    case "alergi":
      return tags.some((t) =>
        ["alergi", "gatal", "bersin", "biduran", "ruam"].some((kw) => t.includes(kw))
      );
    case "vitamin":
      return (
        item.category === "Vitamin & Suplemen" ||
        tags.some((t) =>
          ["vitamin", "imun", "suplemen", "daya tahan", "saraf"].some((kw) =>
            t.includes(kw)
          )
        )
      );
    case "hipertensi":
      return (
        nameLower.includes("amlodipine") ||
        tags.some((t) =>
          ["hipertensi", "darah tinggi", "tensi"].some((kw) => t.includes(kw))
        )
      );
    default:
      return (
        tags.some((t) => t.includes(symptomKey)) ||
        nameLower.includes(symptomKey) ||
        catLower.includes(symptomKey)
      );
  }
}

export function getProductDisplayMeta(item: CatalogProductDTO) {
  const isDevice =
    item.category === "Alat Kesehatan" &&
    (item.unit.toLowerCase() === "pcs" ||
      item.name.toLowerCase().includes("termometer") ||
      item.name.toLowerCase().includes("oximeter"));

  if (isDevice) {
    return {
      label: "Alat Kesehatan",
      isRx: false,
      glyph: null as string | null,
      badgeClass: "bg-[#E8F2F8] text-[#0B2545] border-[#CBD5E1]",
      dotClass: "bg-[#0077B6]",
    };
  }

  if (item.drugClassification === "keras") {
    return {
      label: "Obat Keras (Rx)",
      isRx: true,
      glyph: "K" as string | null,
      badgeClass: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
      dotClass: "bg-[#B91C1C] text-white",
    };
  }

  if (item.drugClassification === "bebas_terbatas") {
    return {
      label: "Bebas Terbatas",
      isRx: false,
      glyph: null as string | null,
      badgeClass: "bg-[#E0F2FE] text-[#005F94] border-[#BAE6FD]",
      dotClass: "bg-[#0077B6]",
    };
  }

  return {
    label: "Obat Bebas",
    isRx: false,
    glyph: null as string | null,
    badgeClass: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dotClass: "bg-[#06D6A0] ring-1 ring-[#047857]/40",
  };
}

export function getStockDisplayMeta(stockQty: number, unit: string) {
  const unitShort = (unit.split(" ")[0] || "unit").toLowerCase();

  if (stockQty <= 0) {
    return {
      status: "out" as const,
      label: "Stok habis",
      className: "text-[#B91C1C] font-semibold",
    };
  }

  if (stockQty < 15) {
    return {
      status: "low" as const,
      label: `Stok menipis (${stockQty} ${unitShort})`,
      className: "text-[#92400E] font-semibold",
    };
  }

  return {
    status: "in" as const,
    label: `Stok aman (${stockQty} ${unitShort})`,
    className: "text-[#047857] font-semibold",
  };
}
