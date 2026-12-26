import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { createBalancedJournal } from "../src/lib/accounting";

// Load .env if not already loaded
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  console.log("1. Upserting Staf Akuntansi Pusat (Jeje Dian)...");
  await prisma.user.upsert({
    where: { email: "jeje.akuntansi@hopecare.id" },
    update: {
      name: "Jeje Dian",
      phone: "0811-2800-105",
      role: "accounting_staff",
      branchId: null,
      isActive: true,
    },
    create: {
      name: "Jeje Dian",
      email: "jeje.akuntansi@hopecare.id",
      passwordHash: hashPassword("Akun#2026"),
      phone: "0811-2800-105",
      role: "accounting_staff",
      branchId: null,
      isActive: true,
    },
  });

  console.log("2. Backfilling JournalEntry.journalType (PJ/PB/OP) & status...");
  const allEntries = await prisma.journalEntry.findMany({
    select: { id: true, referenceType: true, date: true, status: true, journalType: true },
  });

  const dec20Cutoff = new Date("2026-12-20T00:00:00.000+07:00");
  let updatedCount = 0;

  for (const entry of allEntries) {
    const inferredType =
      entry.referenceType === "SALE" || entry.referenceType === "RETURN"
        ? "PJ"
        : entry.referenceType === "RESTOCK" || entry.referenceType === "VENDOR_REFUND"
        ? "PB"
        : "OP";

    const isHistorical = entry.date < dec20Cutoff;
    const targetStatus =
      entry.status === "REVERSED"
        ? "REVERSED"
        : isHistorical
        ? "VALIDATED"
        : "UNVALIDATED";

    await prisma.journalEntry.update({
      where: { id: entry.id },
      data: {
        journalType: inferredType,
        status: targetStatus,
        validatedAt: targetStatus === "VALIDATED" ? new Date() : null,
        validatedBy: targetStatus === "VALIDATED" ? "Jeje Dian" : null,
      },
    });
    updatedCount++;
  }
  console.log(`   Updated ${updatedCount} existing JournalEntry rows.`);

  console.log("3. Backfilling VendorPurchase paidAmount & paymentStatus...");
  const purchases = await prisma.vendorPurchase.findMany({
    select: { id: true, paymentMethod: true, totalCost: true, paidAmount: true },
  });
  for (const vp of purchases) {
    if (vp.paymentMethod === "utang") {
      await prisma.vendorPurchase.update({
        where: { id: vp.id },
        data: {
          paymentStatus:
            vp.paidAmount >= vp.totalCost
              ? "PAID"
              : vp.paidAmount > 0
              ? "PARTIAL"
              : "UNPAID",
        },
      });
    } else {
      await prisma.vendorPurchase.update({
        where: { id: vp.id },
        data: {
          paidAmount: vp.totalCost,
          paymentStatus: "PAID",
        },
      });
    }
  }

  console.log("4. Ensuring realistic Dec 2026 PBF credit purchases & OP journal...");
  const smg = await prisma.branch.findFirst({ where: { code: "SMG" } });
  const bym = await prisma.branch.findFirst({ where: { code: "BYM" } });
  const prod1 = await prisma.product.findFirst({ orderBy: { createdAt: "asc" } });
  const prod2 = await prisma.product.findFirst({ skip: 1, orderBy: { createdAt: "asc" } });

  if (smg && prod1) {
    const ref1 = "PBF-202612-SMG-001";
    const exists1 = await prisma.vendorPurchase.findUnique({ where: { purchaseRef: ref1 } });
    if (!exists1) {
      const totalCost = 1_450_000;
      await prisma.$transaction(async (tx) => {
        await tx.vendorPurchase.create({
          data: {
            purchaseRef: ref1,
            branchId: smg.id,
            productId: prod1.id,
            supplierName: "PT Kimia Farma Trading & Distribution",
            batchNo: "KF-2612A",
            expiredDate: "2028-12",
            qty: 100,
            unitBuyPrice: 14_500,
            totalCost,
            paymentMethod: "utang",
            paidAmount: 0,
            paymentStatus: "UNPAID",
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
          referenceId: ref1,
          journalType: "PB",
          status: "POSTED",
          description: `Restock Kredit PBF PT Kimia Farma Trading (${prod1.name} × 100)`,
          createdBy: "Ajeng Dian",
          lines: [
            { accountCode: "1-104", debit: totalCost, credit: 0, memo: "Persediaan Obat Masuk" },
            { accountCode: "2-101", debit: 0, credit: totalCost, memo: "Utang Usaha PBF" },
          ],
        });
      });
    }
  }

  if (bym && (prod2 || prod1)) {
    const p = prod2 || prod1!;
    const ref2 = "PBF-202612-BYM-002";
    const exists2 = await prisma.vendorPurchase.findUnique({ where: { purchaseRef: ref2 } });
    if (!exists2) {
      const totalCost = 920_000;
      await prisma.$transaction(async (tx) => {
        await tx.vendorPurchase.create({
          data: {
            purchaseRef: ref2,
            branchId: bym.id,
            productId: p.id,
            supplierName: "PT Enseval Putera Megatrading",
            batchNo: "EPM-2612B",
            expiredDate: "2028-10",
            qty: 80,
            unitBuyPrice: 11_500,
            totalCost,
            paymentMethod: "utang",
            paidAmount: 0,
            paymentStatus: "UNPAID",
            refundStatus: "NONE",
            createdBy: "Ela",
            createdAt: new Date("2026-12-24T14:20:00.000+07:00"),
          },
        });
        await createBalancedJournal(tx, {
          entryNumber: "PB-202612-BYM-002",
          date: new Date("2026-12-24T14:20:00.000+07:00"),
          branchId: bym.id,
          referenceType: "RESTOCK",
          referenceId: ref2,
          journalType: "PB",
          status: "POSTED",
          description: `Restock Kredit PBF PT Enseval Putera Megatrading (${p.name} × 80)`,
          createdBy: "Ela",
          lines: [
            { accountCode: "1-104", debit: totalCost, credit: 0, memo: "Persediaan Obat Masuk" },
            { accountCode: "2-101", debit: 0, credit: totalCost, memo: "Utang Usaha PBF" },
          ],
        });
      });
    }

    // Also add 1 realistic Dec 2026 OP expense journal
    const expExists = await prisma.journalEntry.findUnique({
      where: { entryNumber: "OP-202612-BYM-001" },
    });
    if (!expExists) {
      await prisma.$transaction(async (tx) => {
        await createBalancedJournal(tx, {
          entryNumber: "OP-202612-BYM-001",
          date: new Date("2026-12-25T16:00:00.000+07:00"),
          branchId: bym.id,
          referenceType: "EXPENSE",
          referenceId: "EXP-202612-BYM-001",
          journalType: "OP",
          status: "POSTED",
          description: "Beban Operasional — Listrik & Air PLN/PDAM Cabang Banyumanik",
          createdBy: "Jeje Dian",
          lines: [
            { accountCode: "5-201", debit: 425_000, credit: 0, memo: "Beban Listrik & Air" },
            { accountCode: "1-102", debit: 0, credit: 425_000, memo: "Transfer Bank" },
          ],
        });
      });
    }
  }

  const finalCounts = await prisma.journalEntry.groupBy({
    by: ["journalType", "status"],
    _count: { _all: true },
  });
  console.log("5. Final JournalEntry breakdown:", finalCounts);
}

main()
  .catch((e) => {
    console.error("Backfill error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
