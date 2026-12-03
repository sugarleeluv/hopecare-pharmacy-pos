import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

const prisma = new PrismaClient();

function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  console.log("Seeding HOPECARE APOTEK database...");

  // Clear existing data in safe FK order
  await prisma.accountingJournal.deleteMany();
  await prisma.transactionItem.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.consultationMessage.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.branchInventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();

  // 1. Seed 3 Branches
  const smg = await prisma.branch.create({
    data: {
      code: "SMG",
      name: "Apt. HopeCare Diponegoro (Semarang Tengah)",
      shortName: "Semarang Tengah",
      address: "Jl. Pemuda No. 102, Semarang Tengah, Kota Semarang",
      phone: "(024) 841-2900",
      siaNumber: "449.1/Apt-SMG/2026",
      pharmacistName: "apt. Nadia Safira, S.Farm.",
      sipaNumber: "19930412/SIPA_33.74/2022/2041",
      openTime: "08:00",
      closeTime: "21:00",
      isCurrentlyOpen: true,
    },
  });

  const bym = await prisma.branch.create({
    data: {
      code: "BYM",
      name: "Apt. HopeCare Banyumanik",
      shortName: "Banyumanik",
      address: "Jl. Sukun Raya No. 45, Banyumanik, Kota Semarang",
      phone: "(024) 747-1188",
      siaNumber: "449.2/Apt-BYM/2026",
      pharmacistName: "apt. Dimas Prasetyo, S.Farm.",
      sipaNumber: "19910821/SIPA_33.74/2023/1184",
      openTime: "08:00",
      closeTime: "21:00",
      isCurrentlyOpen: true,
    },
  });

  const yk = await prisma.branch.create({
    data: {
      code: "YK",
      name: "Apt. HopeCare Malioboro (Yogyakarta)",
      shortName: "Yogyakarta",
      address: "Jl. Malioboro No. 88, Danurejan, Kota Yogyakarta",
      phone: "(0274) 589-321",
      siaNumber: "449.3/Apt-YK/2026",
      pharmacistName: "apt. Ratna Kusuma, S.Farm.",
      sipaNumber: "19920615/SIPA_34.71/2022/0932",
      openTime: "08:00",
      closeTime: "21:00",
      isCurrentlyOpen: true,
    },
  });

  // 2. Seed 8 Realistic Company-Provisioned Staff Accounts & Registered Customer (with scrypt hashed passwords)
  await prisma.user.create({
    data: {
      name: "Eka Aprilia",
      email: "eka.aprilia@hopecare.id",
      passwordHash: hashPassword("Owner#2026"),
      phone: "0811-2800-100",
      role: "super_admin",
      branchId: null,
    },
  });

  const pharmacistSmg = await prisma.user.create({
    data: {
      name: "apt. Nadia Safira, S.Farm.",
      email: "nadia.apoteker@hopecare.id",
      passwordHash: hashPassword("AptSmg#2026"),
      phone: "0812-2900-201",
      role: "pharmacist",
      branchId: smg.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "Ajeng Dian",
      email: "ajeng.kasir@hopecare.id",
      passwordHash: hashPassword("KasirSmg#2026"),
      phone: "0813-2900-301",
      role: "cashier_admin",
      branchId: smg.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "apt. Dimas Prasetyo, S.Farm.",
      email: "dimas.apoteker@hopecare.id",
      passwordHash: hashPassword("AptBym#2026"),
      phone: "0812-7471-202",
      role: "pharmacist",
      branchId: bym.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "Ela",
      email: "ela.kasir@hopecare.id",
      passwordHash: hashPassword("KasirBym#2026"),
      phone: "0813-7471-302",
      role: "cashier_admin",
      branchId: bym.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "apt. Ratna Kusuma, S.Farm.",
      email: "ratna.apoteker@hopecare.id",
      passwordHash: hashPassword("AptYk#2026"),
      phone: "0812-5893-203",
      role: "pharmacist",
      branchId: yk.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "Sinta Dewi (Kasir YK)",
      email: "kasir.yk@hopecare.id",
      passwordHash: hashPassword("KasirYk#2026"),
      phone: "0813-5893-303",
      role: "cashier_admin",
      branchId: yk.id,
    },
  });

  const customerHendra = await prisma.user.create({
    data: {
      name: "Bpk. Hendra Darmadi",
      email: "hendra.darmadi@gmail.com",
      passwordHash: hashPassword("Pasien#2026"),
      phone: "0812-3456-7890",
      role: "customer",
      branchId: null,
    },
  });

  // 3. Seed 18 Realistic Products (bebas, bebas_terbatas, keras)
  const productSeeds = [
    {
      sku: "PCT-500MG-01",
      name: "Paracetamol 500mg",
      brand: "Kimia Farma",
      unit: "Strip 10 Tablet",
      category: "Demam & Nyeri",
      drugClassification: "bebas",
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
      category: "Demam & Nyeri",
      drugClassification: "bebas_terbatas",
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
      indication: "Alat ukur saturasi oksigen (SpO2) dan denyut nadi (PR) portabel dengan layar OLED.",
      symptomTags: ["sesak", "oksigen", "alkes", "oximeter", "jantung", "napas"],
      batchBase: "OXM-2602",
      exp: "2030-06",
      hpp: 85000,
      sell: 125000,
      stocks: { SMG: 9, BYM: 5, YK: 8 },
    },
  ];

  const createdProducts: Record<string, { id: string; sku: string; name: string; unit: string; hpp: number; sell: number }> = {};

  for (const p of productSeeds) {
    const product = await prisma.product.create({
      data: {
        sku: p.sku,
        name: p.name,
        brand: p.brand,
        unit: p.unit,
        category: p.category,
        drugClassification: p.drugClassification,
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

    const branchMap = [
      { branch: smg, code: "SMG" as const },
      { branch: bym, code: "BYM" as const },
      { branch: yk, code: "YK" as const },
    ];

    for (const b of branchMap) {
      await prisma.branchInventory.create({
        data: {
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
    }
  }

  // 4. Seed Balanced Opening Accounting Journals per Branch
  const openingConfig = [
    { branch: smg, cash: 2500000, bank: 8500000, ref: "OPN-SMG-001" },
    { branch: bym, cash: 1500000, bank: 5000000, ref: "OPN-BYM-001" },
    { branch: yk, cash: 2000000, bank: 6500000, ref: "OPN-YK-001" },
  ];

  const openingDate = new Date("2026-11-23T08:00:00+07:00");

  for (const cfg of openingConfig) {
    const invRows = await prisma.branchInventory.findMany({
      where: { branchId: cfg.branch.id },
    });
    const invValuation = invRows.reduce((sum, r) => sum + r.stockQty * r.buyPriceHpp, 0);
    const totalCapital = cfg.cash + cfg.bank + invValuation;

    await prisma.accountingJournal.createMany({
      data: [
        {
          journalRef: cfg.ref,
          branchId: cfg.branch.id,
          entryDate: openingDate,
          accountCode: "1-101",
          accountName: "Kas Tunai (Laci Kasir POS)",
          debit: cfg.cash,
          credit: 0,
          description: `Saldo Awal Kas Laci POS - ${cfg.branch.shortName}`,
          entryType: "opening",
        },
        {
          journalRef: cfg.ref,
          branchId: cfg.branch.id,
          entryDate: openingDate,
          accountCode: "1-102",
          accountName: "Bank / Kas Digital (QRIS, VA, Transfer Web)",
          debit: cfg.bank,
          credit: 0,
          description: `Saldo Awal Rekening Bank Operasional - ${cfg.branch.shortName}`,
          entryType: "opening",
        },
        {
          journalRef: cfg.ref,
          branchId: cfg.branch.id,
          entryDate: openingDate,
          accountCode: "1-103",
          accountName: "Persediaan Obat & Alat Kesehatan",
          debit: invValuation,
          credit: 0,
          description: `Saldo Awal Persediaan Obat & Alkes - ${cfg.branch.shortName}`,
          entryType: "opening",
        },
        {
          journalRef: cfg.ref,
          branchId: cfg.branch.id,
          entryDate: openingDate,
          accountCode: "3-101",
          accountName: "Modal Disetor Pemilik",
          debit: 0,
          credit: totalCapital,
          description: `Modal Awal Operasional Cabang ${cfg.branch.shortName}`,
          entryType: "opening",
        },
      ],
    });
  }

  // 5. Seed 2 Realistic Web Queue Orders (Semarang Tengah) with Perpetual Journals
  const pct = createdProducts["PCT-500MG-01"];
  const pmg = createdProducts["PMG-SUSP-04"];
  const bkm = createdProducts["BKM-VITC-07"];

  const tx1Sales = pct.sell * 2 + pmg.sell * 1 + 10000 + 2000; // 28000 + 10000 + 2000 = 40000
  const tx1Hpp = pct.hpp * 2 + pmg.hpp * 1; // 18500

  const tx1 = await prisma.transaction.create({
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
      subtotal: pct.sell * 2 + pmg.sell * 1,
      discount: 0,
      shippingFee: 10000,
      packagingFee: 2000,
      totalSales: tx1Sales,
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
            lineTotalSales: pmg.sell,
            lineTotalHpp: pmg.hpp,
          },
        ],
      },
    },
  });

  await prisma.accountingJournal.createMany({
    data: [
      {
        journalRef: tx1.invoiceNumber,
        branchId: smg.id,
        transactionId: tx1.id,
        entryDate: tx1.createdAt,
        accountCode: "1-102",
        accountName: "Bank / Kas Digital (QRIS, VA, Transfer Web)",
        debit: tx1Sales,
        credit: 0,
        description: `Penjualan Web Checkout QRIS - Siti Aminah (${tx1.invoiceNumber})`,
        entryType: "sales",
      },
      {
        journalRef: tx1.invoiceNumber,
        branchId: smg.id,
        transactionId: tx1.id,
        entryDate: tx1.createdAt,
        accountCode: "4-101",
        accountName: "Pendapatan Penjualan (POS & Website)",
        debit: 0,
        credit: tx1Sales,
        description: `Pendapatan Penjualan Web - ${tx1.invoiceNumber}`,
        entryType: "sales",
      },
      {
        journalRef: tx1.invoiceNumber,
        branchId: smg.id,
        transactionId: tx1.id,
        entryDate: tx1.createdAt,
        accountCode: "5-101",
        accountName: "Harga Pokok Penjualan (HPP Obat)",
        debit: tx1Hpp,
        credit: 0,
        description: `HPP Penjualan Web - ${tx1.invoiceNumber}`,
        entryType: "cogs",
      },
      {
        journalRef: tx1.invoiceNumber,
        branchId: smg.id,
        transactionId: tx1.id,
        entryDate: tx1.createdAt,
        accountCode: "1-103",
        accountName: "Persediaan Obat & Alat Kesehatan",
        debit: 0,
        credit: tx1Hpp,
        description: `Pengurangan Persediaan Penjualan - ${tx1.invoiceNumber}`,
        entryType: "cogs",
      },
    ],
  });

  const tx2Sales = bkm.sell + 2000;
  const tx2Hpp = bkm.hpp;

  const tx2 = await prisma.transaction.create({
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
      shippingFee: 0,
      packagingFee: 2000,
      totalSales: tx2Sales,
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
            lineTotalSales: bkm.sell,
            lineTotalHpp: bkm.hpp,
          },
        ],
      },
    },
  });

  await prisma.accountingJournal.createMany({
    data: [
      {
        journalRef: tx2.invoiceNumber,
        branchId: smg.id,
        transactionId: tx2.id,
        entryDate: tx2.createdAt,
        accountCode: "1-102",
        accountName: "Bank / Kas Digital (QRIS, VA, Transfer Web)",
        debit: tx2Sales,
        credit: 0,
        description: `Penjualan Web Click & Collect VA Bank - dr. Agus Santoso (${tx2.invoiceNumber})`,
        entryType: "sales",
      },
      {
        journalRef: tx2.invoiceNumber,
        branchId: smg.id,
        transactionId: tx2.id,
        entryDate: tx2.createdAt,
        accountCode: "4-101",
        accountName: "Pendapatan Penjualan (POS & Website)",
        debit: 0,
        credit: tx2Sales,
        description: `Pendapatan Penjualan Web - ${tx2.invoiceNumber}`,
        entryType: "sales",
      },
      {
        journalRef: tx2.invoiceNumber,
        branchId: smg.id,
        transactionId: tx2.id,
        entryDate: tx2.createdAt,
        accountCode: "5-101",
        accountName: "Harga Pokok Penjualan (HPP Obat)",
        debit: tx2Hpp,
        credit: 0,
        description: `HPP Penjualan Web - ${tx2.invoiceNumber}`,
        entryType: "cogs",
      },
      {
        journalRef: tx2.invoiceNumber,
        branchId: smg.id,
        transactionId: tx2.id,
        entryDate: tx2.createdAt,
        accountCode: "1-103",
        accountName: "Persediaan Obat & Alat Kesehatan",
        debit: 0,
        credit: tx2Hpp,
        description: `Pengurangan Persediaan Penjualan - ${tx2.invoiceNumber}`,
        entryType: "cogs",
      },
    ],
  });

  // 6. Seed 1 Sample Operational Expense (Semarang Tengah)
  await prisma.accountingJournal.createMany({
    data: [
      {
        journalRef: "EXP-SMG-001",
        branchId: smg.id,
        entryDate: new Date("2026-11-23T09:00:00+07:00"),
        accountCode: "6-101",
        accountName: "Beban Operasional Toko",
        debit: 75000,
        credit: 0,
        description: "Beban Operasional: Plastik Klip & Label Etiket Obat",
        entryType: "expense",
      },
      {
        journalRef: "EXP-SMG-001",
        branchId: smg.id,
        entryDate: new Date("2026-11-23T09:00:00+07:00"),
        accountCode: "1-101",
        accountName: "Kas Tunai (Laci Kasir POS)",
        debit: 0,
        credit: 75000,
        description: "Pembayaran Kas: Plastik Klip & Label Etiket Obat",
        entryType: "expense",
      },
    ],
  });

  // 7. Seed 1 Sample Escalated Consultation with Pending Prescription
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
      prescriptionImageUrl: "/logo-hopecare.jpeg",
      prescriptionNotes: "Dokter: dr. Hartono, Sp.PD | R/ Amoxicillin 500mg No. X (3x1 p.c.), R/ Paracetamol 500mg No. X",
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
            content: "Demam 38.5°C dan radang tenggorokan sejak kemarin. Dokter memberi resep Amoxicillin 500mg.",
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

  console.log("Seed completed successfully! 3 branches, 5 users, 18 products, 54 inventories, 2 web orders, 1 consultation, and balanced perpetual journals created.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
