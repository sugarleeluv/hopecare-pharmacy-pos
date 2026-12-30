import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";
import { OFFICIAL_BRANCHES, buildGoogleMapsEmbedUrl } from "../src/lib/branches-config";
import {
  STANDARD_COA,
  createBalancedJournal,
  recordSaleJournal,
} from "../src/lib/accounting";

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  console.log("Seeding HOPECARE APOTEK database (idempotent, preserving existing imageUrl)...");

  // 1. Seed 13 Standard System COA Accounts via upsert
  for (const acc of STANDARD_COA) {
    await prisma.account.upsert({
      where: { code: acc.code },
      update: {
        name: acc.name,
        category: acc.category,
        normalBalance: acc.normalBalance,
        isSystem: acc.isSystem,
        isContra: acc.isContra,
        isActive: true,
      },
      create: {
        code: acc.code,
        name: acc.name,
        category: acc.category,
        normalBalance: acc.normalBalance,
        isSystem: acc.isSystem,
        isContra: acc.isContra,
        isActive: true,
        createdBy: "Sistem",
      },
    });
  }

  // 2. Seed / Upsert 3 Branches from official single source of truth
  const upsertedBranches: Record<string, { id: string; code: string; shortName: string }> = {};
  for (const b of OFFICIAL_BRANCHES) {
    const embedUrl = buildGoogleMapsEmbedUrl(b.address);
    const saved = await prisma.branch.upsert({
      where: { code: b.code },
      update: {
        name: b.name,
        shortName: b.shortName,
        address: b.address,
        city: b.city,
        phone: b.phone,
        whatsapp: b.whatsapp,
        operationalHours: b.operationalHours,
        mapsUrl: b.mapsUrl,
        mapsEmbedUrl: embedUrl,
        siaNumber: b.siaNumber,
        pharmacistName: b.pharmacistName,
        sipaNumber: b.sipaNumber,
        openTime: b.openTime,
        closeTime: b.closeTime,
      },
      create: {
        code: b.code,
        name: b.name,
        shortName: b.shortName,
        address: b.address,
        city: b.city,
        phone: b.phone,
        whatsapp: b.whatsapp,
        operationalHours: b.operationalHours,
        mapsUrl: b.mapsUrl,
        mapsEmbedUrl: embedUrl,
        siaNumber: b.siaNumber,
        pharmacistName: b.pharmacistName,
        sipaNumber: b.sipaNumber,
        openTime: b.openTime,
        closeTime: b.closeTime,
        isCurrentlyOpen: true,
      },
    });
    upsertedBranches[b.code] = saved;
  }
  const smg = upsertedBranches.SMG;
  const bym = upsertedBranches.BYM;
  const yk = upsertedBranches.YK;

  // Ensure current month accounting periods are OPEN for each branch
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  for (const branch of [smg, bym, yk]) {
    await prisma.accountingPeriod.upsert({
      where: {
        year_month_branchId: {
          year: currentYear,
          month: currentMonth,
          branchId: branch.id,
        },
      },
      update: {},
      create: {
        year: currentYear,
        month: currentMonth,
        branchId: branch.id,
        status: "OPEN",
      },
    });

    // Also ensure opening historical period (Nov 2026) exists as OPEN
    await prisma.accountingPeriod.upsert({
      where: {
        year_month_branchId: {
          year: 2026,
          month: 11,
          branchId: branch.id,
        },
      },
      update: {},
      create: {
        year: 2026,
        month: 11,
        branchId: branch.id,
        status: "OPEN",
      },
    });
  }

  // 3. Upsert Staff & Sample Customer Accounts
  await prisma.user.upsert({
    where: { email: "eka.aprilia@hopecare.id" },
    update: {
      name: "Eka Aprilia",
      phone: "0811-2800-100",
      role: "super_admin",
      branchId: null,
    },
    create: {
      name: "Eka Aprilia",
      email: "eka.aprilia@hopecare.id",
      passwordHash: hashPassword("Owner#2026"),
      phone: "0811-2800-100",
      role: "super_admin",
      branchId: null,
    },
  });

  await prisma.user.upsert({
    where: { email: "jeje.akuntansi@hopecare.id" },
    update: {
      name: "Jeje Dian",
      phone: "0811-2800-105",
      role: "accounting_staff",
      branchId: null,
    },
    create: {
      name: "Jeje Dian",
      email: "jeje.akuntansi@hopecare.id",
      passwordHash: hashPassword("Akun#2026"),
      phone: "0811-2800-105",
      role: "accounting_staff",
      branchId: null,
    },
  });

  const pharmacistSmg = await prisma.user.upsert({
    where: { email: "nadia.apoteker@hopecare.id" },
    update: {
      name: "apt. Nadia Safira, S.Farm.",
      phone: "0812-2900-201",
      role: "pharmacist",
      branchId: smg.id,
    },
    create: {
      name: "apt. Nadia Safira, S.Farm.",
      email: "nadia.apoteker@hopecare.id",
      passwordHash: hashPassword("AptSmg#2026"),
      phone: "0812-2900-201",
      role: "pharmacist",
      branchId: smg.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "ajeng.kasir@hopecare.id" },
    update: {
      name: "Ajeng Dian",
      phone: "0813-2900-301",
      role: "cashier_admin",
      branchId: smg.id,
    },
    create: {
      name: "Ajeng Dian",
      email: "ajeng.kasir@hopecare.id",
      passwordHash: hashPassword("KasirSmg#2026"),
      phone: "0813-2900-301",
      role: "cashier_admin",
      branchId: smg.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "dimas.apoteker@hopecare.id" },
    update: {
      name: "apt. Dimas Prasetyo, S.Farm.",
      phone: "0812-7471-202",
      role: "pharmacist",
      branchId: bym.id,
    },
    create: {
      name: "apt. Dimas Prasetyo, S.Farm.",
      email: "dimas.apoteker@hopecare.id",
      passwordHash: hashPassword("AptBym#2026"),
      phone: "0812-7471-202",
      role: "pharmacist",
      branchId: bym.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "ela.kasir@hopecare.id" },
    update: {
      name: "Ela",
      phone: "0813-7471-302",
      role: "cashier_admin",
      branchId: bym.id,
    },
    create: {
      name: "Ela",
      email: "ela.kasir@hopecare.id",
      passwordHash: hashPassword("KasirBym#2026"),
      phone: "0813-7471-302",
      role: "cashier_admin",
      branchId: bym.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "ratna.apoteker@hopecare.id" },
    update: {
      name: "apt. Ratna Kusuma, S.Farm.",
      phone: "0812-5893-203",
      role: "pharmacist",
      branchId: yk.id,
    },
    create: {
      name: "apt. Ratna Kusuma, S.Farm.",
      email: "ratna.apoteker@hopecare.id",
      passwordHash: hashPassword("AptYk#2026"),
      phone: "0812-5893-203",
      role: "pharmacist",
      branchId: yk.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "kasir.yk@hopecare.id" },
    update: {
      name: "Sinta Dewi (Kasir YK)",
      phone: "0813-5893-303",
      role: "cashier_admin",
      branchId: yk.id,
    },
    create: {
      name: "Sinta Dewi (Kasir YK)",
      email: "kasir.yk@hopecare.id",
      passwordHash: hashPassword("KasirYk#2026"),
      phone: "0813-5893-303",
      role: "cashier_admin",
      branchId: yk.id,
    },
  });

  const customerHendra = await prisma.user.upsert({
    where: { email: "hendra.darmadi@gmail.com" },
    update: {
      name: "Bpk. Hendra Darmadi",
      phone: "0812-3456-7890",
      role: "customer",
      branchId: null,
    },
    create: {
      name: "Bpk. Hendra Darmadi",
      email: "hendra.darmadi@gmail.com",
      passwordHash: hashPassword("Pasien#2026"),
      phone: "0812-3456-7890",
      role: "customer",
      branchId: null,
    },
  });

  // 4. Upsert 18 Realistic Products (WITH activeIngredient, NEVER overwriting imageUrl)
  const productSeeds = [
    {
      sku: "PCT-500MG-01",
      name: "Paracetamol 500mg",
      brand: "Kimia Farma",
      unit: "Strip 10 Tablet",
      category: "Demam & Nyeri",
      drugClassification: "bebas",
      activeIngredient: "Paracetamol",
      indication: "Pereda demam tinggi, sakit kepala, nyeri gigi, dan pegal ringan hingga sedang.",
      symptomTags: ["demam", "pusing", "sakit kepala", "nyeri", "panas", "pegal", "sakit gigi"],
      batchBase: "PCT-2608",
      exp: "2027-12",
      hpp: 5500,
      sell: 8500,
      stocks: { SMG: 48, BYM: 22, YK: 36 },
    },
    {
      sku: "AMX-500MG-02",
      name: "Amoxicillin 500mg (Antibiotik)",
      brand: "Bernofarm",
      unit: "Strip 10 Kaplet",
      category: "Obat Resep",
      drugClassification: "keras",
      activeIngredient: "Amoxicillin Trihydrate",
      indication: "Antibiotik spektrum luas untuk infeksi bakteri saluran napas & THT. Wajib resep dokter.",
      symptomTags: ["infeksi", "bakteri", "radang tenggorokan", "antibiotik", "resep"],
      batchBase: "AMX-2601",
      exp: "2027-08",
      hpp: 12000,
      sell: 18000,
      stocks: { SMG: 32, BYM: 14, YK: 25 },
    },
    {
      sku: "CTZ-10MG-03",
      name: "Cetirizine HCl 10mg",
      brand: "Novell Pharma",
      unit: "Strip 10 Kapsul",
      category: "Batuk & Flu",
      drugClassification: "bebas_terbatas",
      activeIngredient: "Cetirizine Hydrochloride",
      indication: "Antihistamin pereda gejala rinitis alergi, bersin-bersin, gatal kulit, dan biduran.",
      symptomTags: ["alergi", "gatal", "bersin", "biduran", "flu", "ruam"],
      batchBase: "CTZ-2605",
      exp: "2028-03",
      hpp: 8000,
      sell: 12500,
      stocks: { SMG: 60, BYM: 40, YK: 50 },
    },
    {
      sku: "PMG-SUSP-04",
      name: "Promag Suspensi Sachet",
      brand: "Kalbe Farma",
      unit: "Box 6 Sachet",
      category: "Lambung & Pencernaan",
      drugClassification: "bebas",
      activeIngredient: "Aluminium Hidroksida & Magnesium Hidroksida",
      indication: "Antasida cair cepat meredakan nyeri ulu hati, asam lambung berlebih, perih, dan mual.",
      symptomTags: ["maag", "asam lambung", "perut kembung", "perih", "mual", "ulu hati", "gerd"],
      batchBase: "PMG-2610",
      exp: "2027-10",
      hpp: 7500,
      sell: 11000,
      stocks: { SMG: 55, BYM: 30, YK: 45 },
    },
    {
      sku: "SLX-SYR-05",
      name: "Siladex Cough & Cold Sirup",
      brand: "Konimex",
      unit: "Botol 60ml",
      category: "Batuk & Flu",
      drugClassification: "bebas_terbatas",
      activeIngredient: "Dextromethorphan HBr & Guaifenesin",
      indication: "Meringankan batuk tidak berdahak, pilek, dan melegakan hidung tersumbat.",
      symptomTags: ["batuk", "flu", "pilek", "hidung tersumbat", "batuk kering"],
      batchBase: "SLX-2604",
      exp: "2027-06",
      hpp: 14000,
      sell: 19500,
      stocks: { SMG: 18, BYM: 8, YK: 14 },
    },
    {
      sku: "MTF-500MG-06",
      name: "Metformin 500mg",
      brand: "Dexa Medica",
      unit: "Strip 10 Tablet",
      category: "Obat Resep",
      drugClassification: "keras",
      activeIngredient: "Metformin Hydrochloride",
      indication: "Antidiabetes oral golongan biguanid untuk mengontrol kadar gula darah Diabetes Tipe 2.",
      symptomTags: ["diabetes", "gula darah", "kencing manis", "resep"],
      batchBase: "MTF-2607",
      exp: "2028-01",
      hpp: 9500,
      sell: 14000,
      stocks: { SMG: 28, BYM: 12, YK: 20 },
    },
    {
      sku: "BKM-VITC-07",
      name: "Blackmores Multivitamin C 500",
      brand: "Kalbe Blackmores",
      unit: "Botol 60 Tablet",
      category: "Vitamin & Suplemen",
      drugClassification: "bebas",
      activeIngredient: "Ascorbic Acid (Vitamin C)",
      indication: "Suplemen Vitamin C pelepasan lambat yang ramah lambung untuk menjaga daya tahan tubuh.",
      symptomTags: ["vitamin", "daya tahan tubuh", "lemas", "imunitas", "suplemen", "capek"],
      batchBase: "BKM-2609",
      exp: "2028-06",
      hpp: 98000,
      sell: 135000,
      stocks: { SMG: 12, BYM: 6, YK: 10 },
    },
    {
      sku: "BTD-ANT-08",
      name: "Betadine Antiseptic Solution",
      brand: "Mundipharma",
      unit: "Botol 30ml",
      category: "Alat Kesehatan",
      drugClassification: "bebas",
      activeIngredient: "Povidone-Iodine 10%",
      indication: "Povidone Iodine 10% untuk mencegah infeksi pada luka lecet, gores, dan luka luar.",
      symptomTags: ["luka", "lecet", "antiseptik", "jatuh", "p3k"],
      batchBase: "BTD-2603",
      exp: "2027-11",
      hpp: 17000,
      sell: 24500,
      stocks: { SMG: 22, BYM: 14, YK: 18 },
    },
    {
      sku: "ANT-DOEN-09",
      name: "Antasida Doen Suspensi 60ml",
      brand: "Erela Generik",
      unit: "Botol 60ml",
      category: "Lambung & Pencernaan",
      drugClassification: "bebas",
      activeIngredient: "Aluminium Hidroksida & Magnesium Hidroksida",
      indication: "Suspensi antasida rasa mint untuk menetralkan asam lambung dan meredakan kembung.",
      symptomTags: ["maag", "lambung", "kembung", "mual", "begah"],
      batchBase: "ANT-2611",
      exp: "2027-09",
      hpp: 5800,
      sell: 9000,
      stocks: { SMG: 35, BYM: 25, YK: 29 },
    },
    {
      sku: "OBH-CMB-10",
      name: "OBH Combi Batuk Berdahak Menthol",
      brand: "Combiphar",
      unit: "Botol 100ml",
      category: "Batuk & Flu",
      drugClassification: "bebas_terbatas",
      activeIngredient: "Succus Liquiritiae & Ammonium Chloride",
      indication: "Ekspektoran herbal untuk mengencerkan dahak dan melegakan tenggorokan gatal.",
      symptomTags: ["batuk", "batuk berdahak", "dahak", "tenggorokan", "flu"],
      batchBase: "OBH-2602",
      exp: "2027-07",
      hpp: 13500,
      sell: 18500,
      stocks: { SMG: 26, BYM: 19, YK: 11 },
    },
    {
      sku: "SML-ANAK-11",
      name: "Sanmol Sirup Demam Anak 60ml",
      brand: "Sanbe Farma",
      unit: "Botol 60ml",
      category: "Ibu & Anak",
      drugClassification: "bebas",
      activeIngredient: "Paracetamol",
      indication: "Sirup Paracetamol rasa buah khusus anak untuk menurunkan demam pasca imunisasi & nyeri.",
      symptomTags: ["demam anak", "demam", "panas anak", "anak", "imunisasi"],
      batchBase: "SML-2606",
      exp: "2027-12",
      hpp: 15000,
      sell: 21500,
      stocks: { SMG: 30, BYM: 18, YK: 22 },
    },
    {
      sku: "ORL-PHR-12",
      name: "Oralit Garam Rehidrasi",
      brand: "Phapros",
      unit: "Pack 5 Sachet",
      category: "Lambung & Pencernaan",
      drugClassification: "bebas",
      activeIngredient: "Natrium Klorida, Kalium Klorida & Glukosa",
      indication: "Menggantikan cairan dan elektrolit tubuh yang hilang akibat diare atau muntah.",
      symptomTags: ["diare", "mencret", "dehidrasi", "muntah", "perut"],
      batchBase: "ORL-2612",
      exp: "2028-04",
      hpp: 4500,
      sell: 7500,
      stocks: { SMG: 70, BYM: 45, YK: 55 },
    },
    {
      sku: "NRB-FRT-13",
      name: "Neurobion Forte Vitamin Saraf",
      brand: "P&G Health",
      unit: "Strip 10 Tablet",
      category: "Vitamin & Suplemen",
      drugClassification: "bebas",
      activeIngredient: "Vitamin B1, Vitamin B6 & Vitamin B12",
      indication: "Kombinasi Vitamin B1, B6, B12 dosis tinggi untuk kesemutan, kebas, dan kelelahan saraf.",
      symptomTags: ["vitamin", "kesemutan", "kebas", "pegal", "lemas", "saraf"],
      batchBase: "NRB-2605",
      exp: "2028-02",
      hpp: 34000,
      sell: 46500,
      stocks: { SMG: 24, BYM: 16, YK: 19 },
    },
    {
      sku: "AML-5MG-14",
      name: "Amlodipine Besylate 5mg",
      brand: "Hexpharm Jaya",
      unit: "Strip 10 Tablet",
      category: "Obat Resep",
      drugClassification: "keras",
      activeIngredient: "Amlodipine Besylate",
      indication: "Antihipertensi golongan CCB untuk menurunkan tekanan darah tinggi. Wajib resep dokter.",
      symptomTags: ["hipertensi", "darah tinggi", "tensi", "resep"],
      batchBase: "AML-2609",
      exp: "2028-05",
      hpp: 6500,
      sell: 11500,
      stocks: { SMG: 40, BYM: 28, YK: 32 },
    },
    {
      sku: "SMV-10MG-15",
      name: "Simvastatin 10mg",
      brand: "Kimia Farma",
      unit: "Strip 10 Tablet",
      category: "Obat Resep",
      drugClassification: "keras",
      activeIngredient: "Simvastatin",
      indication: "Penurun kadar kolesterol LDL dan trigliserida dalam darah. Wajib resep dokter.",
      symptomTags: ["kolesterol", "lemak darah", "tengkuk pegal", "resep"],
      batchBase: "SMV-2608",
      exp: "2027-11",
      hpp: 7000,
      sell: 12000,
      stocks: { SMG: 34, BYM: 11, YK: 26 },
    },
    {
      sku: "INS-EYE-16",
      name: "Insto Regular Tetes Mata 7.5ml",
      brand: "Combiphar",
      unit: "Botol 7.5ml",
      category: "Kesehatan Mata",
      drugClassification: "bebas_terbatas",
      activeIngredient: "Tetrahydrozoline HCl",
      indication: "Mengatasi mata merah, perih, dan iritasi ringan akibat debu, asap, atau layar gadget.",
      symptomTags: ["mata merah", "mata perih", "iritasi mata", "mata kering"],
      batchBase: "INS-2603",
      exp: "2027-10",
      hpp: 12500,
      sell: 17500,
      stocks: { SMG: 29, BYM: 21, YK: 17 },
    },
    {
      sku: "BRR-FT09-17",
      name: "Termometer Digital Beurer FT-09",
      brand: "Beurer Germany",
      unit: "Pcs",
      category: "Alat Kesehatan",
      drugClassification: "bebas",
      activeIngredient: null,
      indication: "Termometer klinis digital tahan air akurasi 0.1°C untuk memantau suhu tubuh saat demam.",
      symptomTags: ["demam", "suhu", "termometer", "alkes", "anak"],
      batchBase: "BRR-2601",
      exp: "2030-12",
      hpp: 46000,
      sell: 65000,
      stocks: { SMG: 12, BYM: 7, YK: 9 },
    },
    {
      sku: "OXM-PLS-18",
      name: "Pulse Oximeter Digital Fingertip",
      brand: "OneMed",
      unit: "Pcs",
      category: "Alat Kesehatan",
      drugClassification: "bebas",
      activeIngredient: null,
      indication: "Alat ukur saturasi oksigen (SpO2) dan denyut nadi (PR) portabel dengan layar OLED.",
      symptomTags: ["sesak", "oksigen", "alkes", "oximeter", "jantung", "napas"],
      batchBase: "OXM-2602",
      exp: "2030-06",
      hpp: 85000,
      sell: 125000,
      stocks: { SMG: 9, BYM: 5, YK: 8 },
    },
  ];

  const createdProducts: Record<
    string,
    { id: string; sku: string; name: string; unit: string; hpp: number; sell: number }
  > = {};

  const branchMap = [
    { branch: smg, code: "SMG" as const },
    { branch: bym, code: "BYM" as const },
    { branch: yk, code: "YK" as const },
  ];

  const existingOpeningMoves = await prisma.stockMovement.findMany({
    where: { type: "OPENING" },
    select: { referenceId: true },
  });
  const existingOpeningSet = new Set(
    existingOpeningMoves.map((m) => m.referenceId).filter(Boolean)
  );
  const openingMovesToCreate: Array<{
    branchId: string;
    productId: string;
    type: string;
    qtyIn: number;
    qtyOut: number;
    unitCost: number;
    balanceAfter: number;
    referenceId: string;
    notes: string;
  }> = [];

  for (const p of productSeeds) {
    // Upsert product WITHOUT imageUrl in update so existing Supabase URLs are preserved!
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        name: p.name,
        brand: p.brand,
        unit: p.unit,
        category: p.category,
        drugClassification: p.drugClassification,
        activeIngredient: p.activeIngredient,
        indication: p.indication,
        symptomTags: JSON.stringify(p.symptomTags),
      },
      create: {
        sku: p.sku,
        name: p.name,
        brand: p.brand,
        unit: p.unit,
        category: p.category,
        drugClassification: p.drugClassification,
        activeIngredient: p.activeIngredient,
        indication: p.indication,
        symptomTags: JSON.stringify(p.symptomTags),
      },
    });

    createdProducts[p.sku] = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      hpp: p.hpp,
      sell: p.sell,
    };

    for (const b of branchMap) {
      const inv = await prisma.branchInventory.upsert({
        where: {
          branchId_productId: {
            branchId: b.branch.id,
            productId: product.id,
          },
        },
        update: {},
        create: {
          branchId: b.branch.id,
          productId: product.id,
          batchNo: `${p.batchBase}-${b.code}`,
          expiredDate: p.exp,
          stockQty: p.stocks[b.code],
          minStockAlert: 15,
          buyPriceHpp: p.hpp,
          sellPrice: p.sell,
        },
      });

      const openingRef = `OPN-${b.code}-${p.sku}`;
      if (!existingOpeningSet.has(openingRef)) {
        openingMovesToCreate.push({
          branchId: b.branch.id,
          productId: product.id,
          type: "OPENING",
          qtyIn: inv.stockQty,
          qtyOut: 0,
          unitCost: inv.buyPriceHpp,
          balanceAfter: inv.stockQty,
          referenceId: openingRef,
          notes: `Saldo awal stok ${b.branch.shortName}`,
        });
      }
    }
  }

  if (openingMovesToCreate.length > 0) {
    await prisma.stockMovement.createMany({ data: openingMovesToCreate });
  }

  // 5. Seed Balanced OPENING JournalEntry per Branch (idempotent by entryNumber)
  const openingConfig = [
    { branch: smg, cash: 2500000, bank: 8500000, ref: "OPN-SMG-001" },
    { branch: bym, cash: 1500000, bank: 5000000, ref: "OPN-BYM-001" },
    { branch: yk, cash: 2000000, bank: 6500000, ref: "OPN-YK-001" },
  ];

  const openingDate = new Date("2026-11-23T08:00:00+07:00");

  for (const cfg of openingConfig) {
    const existingEntry = await prisma.journalEntry.findUnique({
      where: { entryNumber: cfg.ref },
    });
    if (existingEntry) continue;

    const invRows = await prisma.branchInventory.findMany({
      where: { branchId: cfg.branch.id },
    });
    const invValuation = invRows.reduce((sum, r) => sum + r.stockQty * r.buyPriceHpp, 0);
    const totalCapital = cfg.cash + cfg.bank + invValuation;

    await prisma.$transaction(async (tx) => {
      await createBalancedJournal(tx, {
        entryNumber: cfg.ref,
        date: openingDate,
        branchId: cfg.branch.id,
        referenceType: "OPENING",
        referenceId: cfg.ref,
        description: `Saldo Awal Operasional Cabang ${cfg.branch.shortName}`,
        createdBy: "System Seed",
        lines: [
          {
            accountCode: "1-101",
            debit: cfg.cash,
            credit: 0,
            memo: `Saldo Awal Kas Laci - ${cfg.branch.shortName}`,
          },
          {
            accountCode: "1-102",
            debit: cfg.bank,
            credit: 0,
            memo: `Saldo Awal Bank Operasional - ${cfg.branch.shortName}`,
          },
          {
            accountCode: "1-104",
            debit: invValuation,
            credit: 0,
            memo: `Saldo Awal Persediaan Obat - ${cfg.branch.shortName}`,
          },
          {
            accountCode: "3-101",
            debit: 0,
            credit: totalCapital,
            memo: `Modal Disetor Pemilik Cabang ${cfg.branch.shortName}`,
          },
        ],
      });
    });
  }

  // 6. Idempotent Sample Web Transactions (if not already present)
  const pct = createdProducts["PCT-500MG-01"];
  const pmg = createdProducts["PMG-SUSP-04"];
  const bkm = createdProducts["BKM-VITC-07"];

  const existingTx1 = await prisma.transaction.findUnique({
    where: { invoiceNumber: "INV/20261123/SMG/1082" },
  });
  if (!existingTx1) {
    const tx1Sub = pct.sell * 2 + pmg.sell;
    const tx1Sales = tx1Sub + 10000 + 2000;
    const tx1Hpp = pct.hpp * 2 + pmg.hpp;

    await prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          invoiceNumber: "INV/20261123/SMG/1082",
          branchId: smg.id,
          customerName: "Siti Aminah",
          customerPhone: "0812-8877-6611",
          deliveryAddress: "Jl. Pandanaran No. 45, Semarang Tengah",
          clinicalNotes: "Mohon sertakan etiket aturan pakai lengkap",
          channel: "web_online",
          deliveryMethod: "instant_courier",
          paymentMethod: "qris",
          subtotal: tx1Sub,
          discount: 0,
          discountAmount: 0,
          taxAmount: 0,
          shippingFee: 10000,
          packagingFee: 2000,
          totalSales: tx1Sales,
          totalAmount: tx1Sales,
          totalHpp: tx1Hpp,
          status: "pending_queue",
          createdAt: new Date("2026-11-23T09:40:00+07:00"),
          items: {
            create: [
              {
                productId: pct.id,
                productName: pct.name,
                unit: pct.unit,
                qty: 2,
                unitSellPrice: pct.sell,
                unitBuyHpp: pct.hpp,
                unitCost: pct.hpp,
                lineTotalSales: pct.sell * 2,
                lineTotalHpp: pct.hpp * 2,
              },
              {
                productId: pmg.id,
                productName: pmg.name,
                unit: pmg.unit,
                qty: 1,
                unitSellPrice: pmg.sell,
                unitBuyHpp: pmg.hpp,
                unitCost: pmg.hpp,
                lineTotalSales: pmg.sell,
                lineTotalHpp: pmg.hpp,
              },
            ],
          },
        },
      });

      await recordSaleJournal(tx, {
        entryNumber: created.invoiceNumber,
        date: created.createdAt,
        branchId: smg.id,
        transactionId: created.id,
        paymentMethod: "qris",
        subtotal: tx1Sub,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: tx1Sales,
        totalCogs: tx1Hpp,
        description: `Penjualan Web Checkout QRIS - Siti Aminah (${created.invoiceNumber})`,
      });
    });
  }

  const existingTx2 = await prisma.transaction.findUnique({
    where: { invoiceNumber: "INV/20261123/SMG/1095" },
  });
  if (!existingTx2) {
    const tx2Sales = bkm.sell + 2000;
    const tx2Hpp = bkm.hpp;

    await prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          invoiceNumber: "INV/20261123/SMG/1095",
          branchId: smg.id,
          customerName: "dr. Agus Santoso",
          customerPhone: "0811-2777-450",
          deliveryAddress: "Ambil di Apotek (Click & Collect)",
          channel: "web_online",
          deliveryMethod: "pickup_store",
          paymentMethod: "va_bank",
          subtotal: bkm.sell,
          discount: 0,
          discountAmount: 0,
          taxAmount: 0,
          shippingFee: 0,
          packagingFee: 2000,
          totalSales: tx2Sales,
          totalAmount: tx2Sales,
          totalHpp: tx2Hpp,
          status: "preparing",
          createdAt: new Date("2026-11-23T10:15:00+07:00"),
          items: {
            create: [
              {
                productId: bkm.id,
                productName: bkm.name,
                unit: bkm.unit,
                qty: 1,
                unitSellPrice: bkm.sell,
                unitBuyHpp: bkm.hpp,
                unitCost: bkm.hpp,
                lineTotalSales: bkm.sell,
                lineTotalHpp: bkm.hpp,
              },
            ],
          },
        },
      });

      await recordSaleJournal(tx, {
        entryNumber: created.invoiceNumber,
        date: created.createdAt,
        branchId: smg.id,
        transactionId: created.id,
        paymentMethod: "va_bank",
        subtotal: bkm.sell,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: tx2Sales,
        totalCogs: tx2Hpp,
        description: `Penjualan Web Click & Collect VA Bank - dr. Agus Santoso (${created.invoiceNumber})`,
      });
    });
  }

  // 7. Idempotent Sample Operational Expense
  const existingExp = await prisma.journalEntry.findUnique({
    where: { entryNumber: "EXP-SMG-001" },
  });
  if (!existingExp) {
    await prisma.$transaction(async (tx) => {
      await createBalancedJournal(tx, {
        entryNumber: "EXP-SMG-001",
        date: new Date("2026-11-23T09:00:00+07:00"),
        branchId: smg.id,
        referenceType: "EXPENSE",
        referenceId: "EXP-SMG-001",
        description: "Beban Operasional: Plastik Klip & Label Etiket Obat",
        lines: [
          {
            accountCode: "5-201",
            debit: 75000,
            credit: 0,
            memo: "Plastik Klip & Label Etiket Obat",
          },
          {
            accountCode: "1-101",
            debit: 0,
            credit: 75000,
            memo: "Pembayaran Kas Laci",
          },
        ],
      });
    });
  }

  // 8. Idempotent Sample Escalated Consultation
  const existingRx = await prisma.consultation.findUnique({
    where: { rxCode: "RX-SMG-2026-9021" },
  });
  if (!existingRx) {
    const amx = createdProducts["AMX-500MG-02"];
    await prisma.consultation.create({
      data: {
        rxCode: "RX-SMG-2026-9021",
        customerId: customerHendra.id,
        customerName: customerHendra.name,
        customerPhone: customerHendra.phone,
        branchId: smg.id,
        pharmacistId: pharmacistSmg.id,
        mode: "pharmacist_live",
        status: "active",
        prescriptionImageUrl: "/logo-hopecare.webp",
        prescriptionNotes:
          "Dokter: dr. Hartono, Sp.PD | R/ Amoxicillin 500mg No. X (3x1 p.c.), R/ Paracetamol 500mg No. X",
        prescriptionStatus: "pending",
        recommendedProductIds: JSON.stringify([pct.id, amx.id]),
        messages: {
          create: [
            {
              sender: "ai",
              content:
                "Halo Bpk/Ibu! Saya Asisten Kesehatan HopeCare AI. Ceritakan gejala yang dirasakan atau pilih keluhan cepat untuk rekomendasi obat bebas tersedia di Cabang Semarang Tengah.",
              createdAt: new Date("2026-11-23T10:30:00+07:00"),
            },
            {
              sender: "user",
              content:
                "Demam 38.5°C dan radang tenggorokan sejak kemarin. Dokter memberi resep Amoxicillin 500mg.",
              createdAt: new Date("2026-11-23T10:31:00+07:00"),
            },
            {
              sender: "ai",
              content:
                "Untuk demam Anda dapat mengonsumsi Paracetamol 500mg. Karena Amoxicillin termasuk Obat Keras (Rx), silakan eskalasi ke Apoteker cabang untuk verifikasi resep dokter.",
              recommendedProductId: pct.id,
              createdAt: new Date("2026-11-23T10:31:15+07:00"),
            },
            {
              sender: "system",
              content:
                "Handover Tele-Farmasi Diteruskan: Riwayat keluhan telah diteruskan ke apt. Nadia Safira, S.Farm. Anda tidak perlu mengetik ulang gejala.",
              createdAt: new Date("2026-11-23T10:32:00+07:00"),
            },
            {
              sender: "pharmacist",
              content:
                "Halo Pak Hendra, saya apt. Nadia Safira. Resep #RX-SMG-2026-9021 dari dr. Hartono sudah masuk dan sedang saya skrining klinis. Mohon info apakah ada riwayat alergi penisilin?",
              createdAt: new Date("2026-11-23T10:33:00+07:00"),
            },
          ],
        },
      },
    });
  }

  // 8. Seed Master Rekanan (3 PBF + 3 Pelanggan)
  const partnerSeeds = [
    {
      code: "PBF-KF",
      name: "PT Kimia Farma Trading & Distribution",
      type: "SUPPLIER",
      category: "PBF Nasional",
      phone: "0811-2900-881",
      contactPerson: "Bpk. Agus Santoso",
      address: "Jl. Pemuda No. 135, Kota Semarang, Jawa Tengah",
      bankAccount: "BCA 009-301-8811 a.n. PT Kimia Farma Trading",
      defaultDueDays: 30,
    },
    {
      code: "PBF-EPM",
      name: "PT Enseval Putera Megatrading",
      type: "SUPPLIER",
      category: "PBF Nasional",
      phone: "0811-2900-882",
      contactPerson: "Ibu Ratna Dewi",
      address: "Kawasan Industri Candi Blok 12, Semarang Barat",
      bankAccount: "Mandiri 135-00-8822100 a.n. PT Enseval Putera Megatrading",
      defaultDueDays: 30,
    },
    {
      code: "PBF-AAM",
      name: "PT Anugrah Argon Medica",
      type: "SUPPLIER",
      category: "PBF Nasional",
      phone: "0811-2900-883",
      contactPerson: "Bpk. Hendro Wijaya",
      address: "Jl. Ringroad Utara No. 88, Sleman, D.I. Yogyakarta",
      bankAccount: "BNI 024-881-9902 a.n. PT Anugrah Argon Medica",
      defaultDueDays: 30,
    },
    {
      code: "CUST-001",
      name: "Budi Santoso",
      type: "CUSTOMER",
      category: "Member",
      phone: "0812-3456-1101",
      address: "Jl. Pandanaran No. 45, Semarang Tengah",
      defaultDueDays: 0,
    },
    {
      code: "CUST-002",
      name: "Siti Aminah",
      type: "CUSTOMER",
      category: "Umum",
      phone: "0813-7788-2202",
      address: "Jl. Prof. Soedarto No. 88, Tembalang, Semarang",
      defaultDueDays: 0,
    },
    {
      code: "CUST-003",
      name: "Klinik Pratama Medika",
      type: "CUSTOMER",
      category: "Klinik/Instansi",
      phone: "0811-2233-4403",
      contactPerson: "dr. Adi Pratama, Sp.PD",
      address: "Jl. Kaliurang KM 6,5, Yogyakarta",
      defaultDueDays: 0,
    },
  ];

  const seededPartners: Record<string, { id: string; name: string }> = {};
  for (const ps of partnerSeeds) {
    const saved = await prisma.partner.upsert({
      where: { code: ps.code },
      update: {
        name: ps.name,
        type: ps.type,
        category: ps.category,
        phone: ps.phone,
        contactPerson: ps.contactPerson ?? null,
        address: ps.address,
        bankAccount: ps.bankAccount ?? null,
        defaultDueDays: ps.defaultDueDays,
        isActive: true,
      },
      create: {
        code: ps.code,
        name: ps.name,
        type: ps.type,
        category: ps.category,
        phone: ps.phone,
        contactPerson: ps.contactPerson ?? null,
        address: ps.address,
        bankAccount: ps.bankAccount ?? null,
        defaultDueDays: ps.defaultDueDays,
        isActive: true,
      },
      select: { id: true, name: true },
    });
    seededPartners[ps.code] = saved;
  }

  // 9. Seed Jurnal Modal Awal (1 Des 2026, tipe JU, status POSTED)
  const modalEntryNo = "JU-202612-MODAL-001";
  const existingModal = await prisma.journalEntry.findUnique({
    where: { entryNumber: modalEntryNo },
  });
  if (!existingModal) {
    await prisma.$transaction(async (tx) => {
      await createBalancedJournal(tx, {
        entryNumber: modalEntryNo,
        date: new Date("2026-12-01T08:00:00.000+07:00"),
        branchId: smg.id,
        referenceType: "OPENING",
        referenceId: "MODAL-AWAL-202612",
        journalType: "JU",
        status: "POSTED",
        isManual: false,
        partnerName: "Eka Aprilia (Pemilik)",
        description: "Setoran Modal Awal Operasional HopeCare Apotek — Desember 2026",
        createdBy: "Jeje Dian",
        lines: [
          { accountCode: "1-101", debit: 25_000_000, credit: 0, memo: "Kas Awal" },
          { accountCode: "1-102", debit: 125_000_000, credit: 0, memo: "Saldo Bank Awal" },
          { accountCode: "3-101", debit: 0, credit: 150_000_000, memo: "Modal Pemilik" },
        ],
      });
    });
  }

  // 10. Seed Transaksi Realistis Desember 2026 (PJ, PB Kredit, OP Beban, dan 1 JU DRAFT)
  const pjDecNo = "PJ-202612-SMG-001";
  if (!(await prisma.journalEntry.findUnique({ where: { entryNumber: pjDecNo } }))) {
    await prisma.$transaction(async (tx) => {
      await createBalancedJournal(tx, {
        entryNumber: pjDecNo,
        date: new Date("2026-12-18T11:20:00.000+07:00"),
        branchId: smg.id,
        referenceType: "SALE",
        referenceId: "INV/20261218/SMG/001",
        journalType: "PJ",
        status: "POSTED",
        partnerId: seededPartners["CUST-001"]?.id ?? null,
        partnerName: seededPartners["CUST-001"]?.name ?? "Budi Santoso",
        description: "Penjualan POS Cabang Semarang Tengah (QRIS — Budi Santoso)",
        createdBy: "Ajeng Dian",
        lines: [
          { accountCode: "1-102", debit: 185_000, credit: 0, memo: "Penerimaan QRIS" },
          { accountCode: "4-101", debit: 0, credit: 185_000, memo: "Pendapatan Penjualan" },
          { accountCode: "5-101", debit: 120_000, credit: 0, memo: "HPP Obat Terjual" },
          { accountCode: "1-104", debit: 0, credit: 120_000, memo: "Pengurangan Persediaan" },
        ],
      });
    });
  }

  const pbf1Ref = "PBF-202612-SMG-001";
  const pbf1Partner = seededPartners["PBF-KF"];
  if (pbf1Partner) {
    const vp1 = await prisma.vendorPurchase.findUnique({ where: { purchaseRef: pbf1Ref } });
    if (vp1) {
      await prisma.vendorPurchase.update({
        where: { id: vp1.id },
        data: {
          partnerId: pbf1Partner.id,
          dueDate: new Date("2027-01-21T23:59:59.000+07:00"),
        },
      });
    } else if (pct) {
      await prisma.$transaction(async (tx) => {
        await tx.vendorPurchase.create({
          data: {
            purchaseRef: pbf1Ref,
            branchId: smg.id,
            productId: pct.id,
            partnerId: pbf1Partner.id,
            supplierName: pbf1Partner.name,
            batchNo: "KF-2612A",
            expiredDate: "2028-12",
            qty: 100,
            unitBuyPrice: 14_500,
            totalCost: 1_450_000,
            paymentMethod: "utang",
            paidAmount: 0,
            paymentStatus: "UNPAID",
            dueDate: new Date("2027-01-21T23:59:59.000+07:00"),
            refundStatus: "NONE",
            createdBy: "Ajeng Dian",
            createdAt: new Date("2026-12-22T10:15:00.000+07:00"),
          },
        });
        await createBalancedJournal(tx, {
          entryNumber: "PB-202612-SMG-001",
          date: new Date("2026-12-22T10:15:00.000+07:00"),
          branchId: smg.id,
          referenceType: "RESTOCK",
          referenceId: pbf1Ref,
          journalType: "PB",
          status: "POSTED",
          partnerId: pbf1Partner.id,
          partnerName: pbf1Partner.name,
          description: `Restock Kredit PBF ${pbf1Partner.name} (100 unit)`,
          createdBy: "Ajeng Dian",
          lines: [
            { accountCode: "1-104", debit: 1_450_000, credit: 0, memo: "Persediaan Obat Masuk" },
            { accountCode: "2-101", debit: 0, credit: 1_450_000, memo: "Utang Dagang PBF" },
          ],
        });
      });
    }
  }

  const pbf2Ref = "PBF-202612-BYM-002";
  const pbf2Partner = seededPartners["PBF-EPM"];
  if (pbf2Partner) {
    const vp2 = await prisma.vendorPurchase.findUnique({ where: { purchaseRef: pbf2Ref } });
    if (vp2) {
      await prisma.vendorPurchase.update({
        where: { id: vp2.id },
        data: {
          partnerId: pbf2Partner.id,
          dueDate: new Date("2027-01-23T23:59:59.000+07:00"),
        },
      });
    }
  }

  const juDraftNo = "JU-202612-DRAFT-001";
  if (!(await prisma.journalEntry.findUnique({ where: { entryNumber: juDraftNo } }))) {
    await prisma.$transaction(async (tx) => {
      await createBalancedJournal(tx, {
        entryNumber: juDraftNo,
        date: new Date("2026-12-26T09:00:00.000+07:00"),
        branchId: yk.id,
        referenceType: "CORRECTION",
        referenceId: "DRAFT-PRIVE-DEC26",
        journalType: "JU",
        status: "DRAFT",
        isManual: true,
        partnerName: "Eka Aprilia (Pemilik)",
        description: "Draft Jurnal Penyesuaian Prive Pemilik Akhir Bulan Desember 2026",
        createdBy: "Jeje Dian",
        lines: [
          { accountCode: "3-102", debit: 2_500_000, credit: 0, memo: "Prive Pemilik" },
          { accountCode: "1-102", debit: 0, credit: 2_500_000, memo: "Transfer Bank" },
        ],
      });
    });
  }

  // Seed 1 sample JK (Jurnal Koreksi) linked to a reversed OP entry
  const jkSampleNo = "JK-202612-SMG-001";
  if (!(await prisma.journalEntry.findUnique({ where: { entryNumber: jkSampleNo } }))) {
    await prisma.$transaction(async (tx) => {
      const orig = await createBalancedJournal(tx, {
        entryNumber: "OP-202612-SMG-REV",
        date: new Date("2026-12-20T15:00:00.000+07:00"),
        branchId: smg.id,
        referenceType: "EXPENSE",
        referenceId: "EXP-SMG-DUP",
        journalType: "OP",
        status: "REVERSED",
        partnerName: "PLN Cabang Semarang",
        description: "Beban Listrik Cabang Semarang Tengah (Input Ganda)",
        createdBy: "Jeje Dian",
        lines: [
          { accountCode: "5-201", debit: 350_000, credit: 0, memo: "Beban Listrik" },
          { accountCode: "1-102", debit: 0, credit: 350_000, memo: "Transfer Bank" },
        ],
      });
      await tx.journalEntry.update({
        where: { id: orig.id },
        data: { cancelReason: "Koreksi input ganda tagihan listrik Desember" },
      });
      await createBalancedJournal(tx, {
        entryNumber: jkSampleNo,
        date: new Date("2026-12-20T15:10:00.000+07:00"),
        branchId: smg.id,
        referenceType: "CORRECTION",
        referenceId: orig.entryNumber,
        journalType: "JK",
        status: "POSTED",
        correctedJournalId: orig.id,
        partnerName: "PLN Cabang Semarang",
        isCorrection: true,
        description: "[Koreksi OP-202612-SMG-REV] Pembalikan input ganda tagihan listrik",
        createdBy: "Jeje Dian",
        lines: [
          { accountCode: "1-102", debit: 350_000, credit: 0, memo: "Reversal Transfer Bank" },
          { accountCode: "5-201", debit: 0, credit: 350_000, memo: "Reversal Beban Listrik" },
        ],
      });
    },
    { maxWait: 15000, timeout: 30000 }
    );
  }

  // Normalize any legacy VALIDATED/UNVALIDATED journal statuses to POSTED
  await prisma.journalEntry.updateMany({
    where: { status: { in: ["VALIDATED", "UNVALIDATED"] } },
    data: { status: "POSTED" },
  });

  console.log(
    "Idempotent V2.2 seed completed: 13 system COA accounts, 6 Partners (3 PBF + 3 Customer), Jeje Dian, Jurnal Modal Awal, and Dec 2026 PJ/PB/OP/JU DRAFT entries."
  );
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
