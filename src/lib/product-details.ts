import type { CatalogProductDTO } from "@/types/hopecare";

export interface ProductDetailMeta {
  kemasan: string;
  kategori: string;
  deskripsi: string;
  isRx: boolean;
  isMedicalDevice: boolean;
  aturanPakai?: string;
  caraPenggunaan?: string;
  golonganLabel: string;
}

export function toProductSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const PRODUCT_DETAIL_BY_SKU: Record<string, ProductDetailMeta> = {
  "PCT-500MG-01": {
    kemasan: "Strip 10 Tablet",
    kategori: "Demam & Nyeri",
    deskripsi:
      "Paracetamol 500mg membantu menurunkan demam serta meredakan nyeri ringan hingga sedang seperti sakit kepala, sakit gigi, dan pegal.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Dewasa: 1–2 tablet, 3–4 kali sehari setelah makan (maks. 8 tablet/hari).",
    golonganLabel: "Obat Bebas",
  },
  "AMX-500MG-02": {
    kemasan: "Strip 10 Kaplet",
    kategori: "Obat Resep",
    deskripsi:
      "Antibiotik golongan penisilin spektrum luas untuk mengatasi infeksi bakteri pada saluran pernapasan, THT, dan saluran kemih. Wajib dihabiskan sesuai anjuran dokter.",
    isRx: true,
    isMedicalDevice: false,
    aturanPakai: "Sesuai resep dokter",
    golonganLabel: "Obat Keras (Rx)",
  },
  "CTZ-10MG-03": {
    kemasan: "Strip 10 Kapsul",
    kategori: "Alergi",
    deskripsi:
      "Antihistamin generasi kedua untuk meredakan gejala rinitis alergi, bersin-bersin, hidung gatal, mata berair, dan biduran (urtikaria).",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Dewasa & anak >12 tahun: 1 kapsul sekali sehari, sebaiknya malam hari.",
    golonganLabel: "Obat Bebas Terbatas",
  },
  "PMG-SUSP-04": {
    kemasan: "Box 6 Sachet",
    kategori: "Lambung & Pencernaan",
    deskripsi:
      "Antasida cair dalam kemasan sachet praktis untuk menetralkan asam lambung berlebih, meredakan nyeri ulu hati, mual, dan perut kembung.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "1–2 sachet, 3–4 kali sehari. Diminum 1 jam sebelum atau 2 jam sesudah makan.",
    golonganLabel: "Obat Bebas",
  },
  "SLX-SYR-05": {
    kemasan: "Botol 60 ml",
    kategori: "Batuk & Flu",
    deskripsi:
      "Sirup obat batuk dan pilek tanpa alkohol untuk meringankan batuk tidak berdahak, pilek, serta membantu melegakan hidung tersumbat.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Dewasa: 2 sendok takar (10 ml), 3 kali sehari setelah makan.",
    golonganLabel: "Obat Bebas Terbatas",
  },
  "MTF-500MG-06": {
    kemasan: "Strip 10 Tablet",
    kategori: "Obat Resep",
    deskripsi:
      "Antidiabetes oral golongan biguanid yang membantu mengontrol kadar gula darah pada pasien diabetes melitus tipe 2.",
    isRx: true,
    isMedicalDevice: false,
    aturanPakai: "Sesuai resep dokter",
    golonganLabel: "Obat Keras (Rx)",
  },
  "BKM-VITC-07": {
    kemasan: "Botol 60 Tablet",
    kategori: "Vitamin & Suplemen",
    deskripsi:
      "Membantu memelihara daya tahan tubuh dan memenuhi kebutuhan vitamin C harian dengan formula pelepasan bertahap yang ramah di lambung.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "1 tablet sehari setelah makan.",
    golonganLabel: "Vitamin & Suplemen",
  },
  "BTD-ANT-08": {
    kemasan: "Botol 30 ml",
    kategori: "P3K & Antiseptik",
    deskripsi:
      "Larutan antiseptik Povidone-Iodine 10% untuk membersihkan dan mencegah infeksi pada luka lecet, luka gores, maupun luka bakar ringan.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Oleskan tipis pada area luka yang telah dibersihkan, 1–2 kali sehari.",
    golonganLabel: "Obat Bebas",
  },
  "ANT-DOEN-09": {
    kemasan: "Botol 60 ml",
    kategori: "Lambung & Pencernaan",
    deskripsi:
      "Suspensi antasida rasa mint untuk menetralkan asam lambung berlebih, mengurangi perih ulu hati, mual, dan rasa penuh pada perut.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "1–2 sendok takar (5–10 ml), 3–4 kali sehari. Kocok dahulu sebelum diminum.",
    golonganLabel: "Obat Bebas",
  },
  "OBH-CMB-10": {
    kemasan: "Botol 100 ml",
    kategori: "Batuk & Flu",
    deskripsi:
      "Sirup ekspektoran dengan sensasi menthol untuk membantu mengencerkan dahak, meredakan batuk berdahak, dan melegakan tenggorokan.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Dewasa: 3 sendok takar (15 ml), 1–4 kali sehari setelah makan.",
    golonganLabel: "Obat Bebas Terbatas",
  },
  "SML-ANAK-11": {
    kemasan: "Botol 60 ml",
    kategori: "Ibu & Anak",
    deskripsi:
      "Sirup Paracetamol rasa buah khusus anak untuk menurunkan demam, termasuk demam pasca imunisasi, serta meringankan nyeri ringan.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Anak 2–6 tahun: 5–10 ml, 3–4 kali sehari sesuai berat badan.",
    golonganLabel: "Obat Bebas",
  },
  "ORL-PHR-12": {
    kemasan: "Pack 5 Sachet",
    kategori: "Lambung & Pencernaan",
    deskripsi:
      "Garam rehidrasi oral untuk mencegah dan mengatasi dehidrasi serta menggantikan cairan dan elektrolit tubuh yang hilang akibat diare.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Larutkan 1 sachet dalam 200 ml air matang, minum sedikit demi sedikit setiap selesai BAB.",
    golonganLabel: "Obat Bebas",
  },
  "NRB-FRT-13": {
    kemasan: "Strip 10 Tablet",
    kategori: "Vitamin & Suplemen",
    deskripsi:
      "Kombinasi Vitamin B1, B6, dan B12 dosis tinggi untuk membantu menjaga kesehatan fungsi saraf serta meredakan kesemutan dan kebas.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "1 tablet sehari setelah makan.",
    golonganLabel: "Vitamin & Suplemen",
  },
  "AML-5MG-14": {
    kemasan: "Strip 10 Tablet",
    kategori: "Obat Resep",
    deskripsi:
      "Obat antihipertensi golongan penghambat kanal kalsium (CCB) untuk membantu menurunkan dan mengontrol tekanan darah tinggi.",
    isRx: true,
    isMedicalDevice: false,
    aturanPakai: "Sesuai resep dokter",
    golonganLabel: "Obat Keras (Rx)",
  },
  "SMV-10MG-15": {
    kemasan: "Strip 10 Tablet",
    kategori: "Obat Resep",
    deskripsi:
      "Obat golongan statin untuk membantu menurunkan kadar kolesterol LDL dan trigliserida dalam darah disertai pola makan sehat.",
    isRx: true,
    isMedicalDevice: false,
    aturanPakai: "Sesuai resep dokter",
    golonganLabel: "Obat Keras (Rx)",
  },
  "INS-EYE-16": {
    kemasan: "Botol 7.5 ml",
    kategori: "Kesehatan Mata",
    deskripsi:
      "Tetes mata steril untuk meredakan mata merah, perih, dan iritasi ringan akibat debu, asap, angin, atau paparan layar terlalu lama.",
    isRx: false,
    isMedicalDevice: false,
    aturanPakai: "Teteskan 2–3 tetes pada masing-masing mata, 3–4 kali sehari bila perlu.",
    golonganLabel: "Obat Bebas Terbatas",
  },
  "BRR-FT09-17": {
    kemasan: "1 Unit",
    kategori: "Alat Kesehatan",
    deskripsi:
      "Termometer klinis digital tahan air dengan akurasi pengukuran 0,1°C, memori pengukuran terakhir, dan bunyi bip penanda selesai.",
    isRx: false,
    isMedicalDevice: true,
    caraPenggunaan:
      "Tekan tombol daya, letakkan ujung sensor di ketiak atau bawah lidah hingga terdengar bunyi bip, lalu baca hasil pada layar LCD.",
    golonganLabel: "Alat Kesehatan",
  },
  "OXM-PLS-18": {
    kemasan: "1 Unit",
    kategori: "Alat Kesehatan",
    deskripsi:
      "Alat pengukur kadar saturasi oksigen dalam darah (SpO2) dan denyut nadi (PR) portabel dengan layar OLED yang jelas dan hemat daya.",
    isRx: false,
    isMedicalDevice: true,
    caraPenggunaan:
      "Jepitkan alat pada jari telunjuk dalam posisi duduk rileks, tekan tombol daya, dan tunggu 5–8 detik hingga angka SpO2 dan denyut nadi stabil.",
    golonganLabel: "Alat Kesehatan",
  },
};

export function getProductDetailMeta(
  product: CatalogProductDTO
): ProductDetailMeta {
  const matched = PRODUCT_DETAIL_BY_SKU[product.sku];
  if (matched) return matched;

  const isRx = product.drugClassification === "keras";
  const isMedicalDevice =
    product.category.toLowerCase().includes("alat kesehatan") &&
    !product.activeIngredient;

  return {
    kemasan: product.unit,
    kategori: product.category,
    deskripsi: product.indication,
    isRx,
    isMedicalDevice,
    aturanPakai: isRx
      ? "Sesuai resep dokter"
      : isMedicalDevice
      ? undefined
      : "Gunakan sesuai petunjuk pada kemasan atau anjuran apoteker.",
    caraPenggunaan: isMedicalDevice
      ? "Ikuti petunjuk penggunaan pada buku manual perangkat."
      : undefined,
    golonganLabel: isRx
      ? "Obat Keras (Rx)"
      : isMedicalDevice
      ? "Alat Kesehatan"
      : product.drugClassification === "bebas_terbatas"
      ? "Obat Bebas Terbatas"
      : "Obat Bebas",
  };
}

export function findProductBySlug(
  products: CatalogProductDTO[],
  slug: string
): CatalogProductDTO | null {
  const normalized = slug.trim().toLowerCase();
  return (
    products.find(
      (p) =>
        toProductSlug(p.name) === normalized ||
        p.sku.toLowerCase() === normalized ||
        p.id === slug
    ) ?? null
  );
}
