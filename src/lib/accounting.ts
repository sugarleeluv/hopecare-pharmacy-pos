import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export const COA = {
  "1-101": { code: "1-101", name: "Kas Tunai (Laci Kasir POS)", category: "Aset Lancar", normal: "debit" },
  "1-102": { code: "1-102", name: "Bank / Kas Digital (QRIS, VA, Transfer Web)", category: "Aset Lancar", normal: "debit" },
  "1-103": { code: "1-103", name: "Persediaan Obat & Alat Kesehatan", category: "Aset Lancar", normal: "debit" },
  "2-101": { code: "2-101", name: "Utang Dagang (Pembelian Stok Tempo ke PBF)", category: "Liabilitas", normal: "credit" },
  "3-101": { code: "3-101", name: "Modal Disetor Pemilik", category: "Ekuitas", normal: "credit" },
  "4-101": { code: "4-101", name: "Pendapatan Penjualan Obat", category: "Pendapatan", normal: "credit" },
  "4-102": { code: "4-102", name: "Pendapatan Ongkir & Kemasan", category: "Pendapatan", normal: "credit" },
  "5-101": { code: "5-101", name: "Harga Pokok Penjualan (HPP Obat)", category: "Beban Pokok", normal: "debit" },
  "6-101": { code: "6-101", name: "Beban Operasional Toko", category: "Beban Operasional", normal: "debit" },
} as const;

export type CoaCode = keyof typeof COA;

export function getPaymentAccountCode(paymentMethod: string): CoaCode {
  switch (paymentMethod) {
    case "cash_pos":
    case "cash_counter":
    case "kas":
    case "Tunai":
      return "1-101";
    case "utang":
    case "kredit":
      return "2-101";
    default:
      return "1-102";
  }
}

export async function postSalePerpetualJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    transactionId: string;
    paymentMethod: string;
    productRevenue: number;
    shippingAndPackagingRevenue: number;
    totalSales: number;
    totalHpp: number;
    descriptionPrefix: string;
  }
) {
  const cashOrBankCode = getPaymentAccountCode(params.paymentMethod);
  const cashOrBankName = COA[cashOrBankCode].name;
  const now = new Date();

  const entries: Prisma.AccountingJournalCreateManyInput[] = [
    // Pair 1: Cash/Bank Debit vs Separated Revenue Credits (4-101 & 4-102)
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: cashOrBankCode,
      accountName: cashOrBankName,
      debit: params.totalSales,
      credit: 0,
      description: `${params.descriptionPrefix} (${params.journalRef})`,
      entryType: "sales",
    },
  ];

  if (params.productRevenue > 0) {
    entries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-101",
      accountName: COA["4-101"].name,
      debit: 0,
      credit: params.productRevenue,
      description: `Pendapatan Penjualan Obat ${params.journalRef}`,
      entryType: "sales",
    });
  }

  if (params.shippingAndPackagingRevenue > 0) {
    entries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-102",
      accountName: COA["4-102"].name,
      debit: 0,
      credit: params.shippingAndPackagingRevenue,
      description: `Pendapatan Ongkir & Kemasan ${params.journalRef}`,
      entryType: "sales",
    });
  }

  // Pair 2: Perpetual COGS & Inventory reduction
  entries.push(
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "5-101",
      accountName: COA["5-101"].name,
      debit: params.totalHpp,
      credit: 0,
      description: `HPP Obat Terjual (${params.journalRef})`,
      entryType: "cogs",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "1-103",
      accountName: COA["1-103"].name,
      debit: 0,
      credit: params.totalHpp,
      description: `Pengurangan Persediaan Obat (${params.journalRef})`,
      entryType: "cogs",
    }
  );

  await tx.accountingJournal.createMany({ data: entries });
  return entries;
}

export async function postRestockPerpetualJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    paymentMethod: "kas" | "bank" | "utang";
    totalCost: number;
    productName: string;
    qty: number;
    supplierName: string;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentMethod);
  const now = new Date();

  const entries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "1-103",
      accountName: COA["1-103"].name,
      debit: params.totalCost,
      credit: 0,
      description: `Restock ${params.qty} unit ${params.productName} dari ${params.supplierName}`,
      entryType: "restock",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: creditCode,
      accountName: COA[creditCode].name,
      debit: 0,
      credit: params.totalCost,
      description:
        params.paymentMethod === "utang"
          ? `Utang Dagang Faktur PBF ${params.supplierName} (${params.journalRef})`
          : `Pembayaran Restock PBF ${params.supplierName} (${params.journalRef})`,
      entryType: "restock",
    },
  ];

  await tx.accountingJournal.createMany({ data: entries });
  return entries;
}

export async function postOperationalExpenseJournals(
  tx: Prisma.TransactionClient,
  params: {
    journalRef: string;
    branchId: string;
    paymentSource: "kas" | "bank";
    amount: number;
    category: string;
    notes?: string;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentSource);
  const now = new Date();
  const detail = params.notes ? `${params.category} - ${params.notes}` : params.category;

  const entries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "6-101",
      accountName: COA["6-101"].name,
      debit: params.amount,
      credit: 0,
      description: `Beban Operasional: ${detail}`,
      entryType: "expense",
    },
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: creditCode,
      accountName: COA[creditCode].name,
      debit: 0,
      credit: params.amount,
      description: `Pembayaran ${params.paymentSource === "kas" ? "Kas" : "Bank"}: ${detail}`,
      entryType: "expense",
    },
  ];

  await tx.accountingJournal.createMany({ data: entries });
  return entries;
}

export async function computeFinancialReports(branchId?: string | null) {
  const isAll = !branchId || branchId === "all";
  const journalWhere = isAll ? {} : { branchId };
  const inventoryWhere = isAll ? {} : { branchId };

  const [journals, inventories] = await Promise.all([
    prisma.accountingJournal.findMany({
      where: journalWhere,
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
      },
      orderBy: [{ entryDate: "desc" }, { id: "desc" }],
    }),
    prisma.branchInventory.findMany({
      where: inventoryWhere,
      include: {
        product: { select: { sku: true, name: true, unit: true, category: true } },
        branch: { select: { code: true, shortName: true } },
      },
    }),
  ]);

  let cashDebit = 0;
  let cashCredit = 0;
  let bankDebit = 0;
  let bankCredit = 0;
  let openingCashAndBank = 0;
  let cashInflows = 0;
  let cashOutflows = 0;

  let revenue = 0;
  let cogs = 0;
  let operatingExpenses = 0;
  let accountsPayable = 0;
  let inventoryLedgerBalance = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  for (const j of journals) {
    totalDebit += j.debit;
    totalCredit += j.credit;

    if (j.accountCode === "1-101") {
      cashDebit += j.debit;
      cashCredit += j.credit;
      if (j.entryType === "opening") openingCashAndBank += j.debit - j.credit;
      else if (j.entryType === "sales") cashInflows += j.debit;
      else cashOutflows += j.credit;
    } else if (j.accountCode === "1-102") {
      bankDebit += j.debit;
      bankCredit += j.credit;
      if (j.entryType === "opening") openingCashAndBank += j.debit - j.credit;
      else if (j.entryType === "sales") cashInflows += j.debit;
      else cashOutflows += j.credit;
    } else if (j.accountCode === "1-103") {
      inventoryLedgerBalance += j.debit - j.credit;
    } else if (j.accountCode === "2-101") {
      accountsPayable += j.credit - j.debit;
    } else if (j.accountCode === "4-101" || j.accountCode === "4-102") {
      revenue += j.credit - j.debit;
    } else if (j.accountCode === "5-101") {
      cogs += j.debit - j.credit;
    } else if (j.accountCode === "6-101") {
      operatingExpenses += j.debit - j.credit;
    }
  }

  const cashBalance = cashDebit - cashCredit;
  const bankBalance = bankDebit - bankCredit;
  const totalCashAndBank = cashBalance + bankBalance;
  const grossProfit = revenue - cogs;
  const netProfit = grossProfit - operatingExpenses;

  const inventoryValuation = inventories.reduce(
    (sum, item) => sum + item.stockQty * item.buyPriceHpp,
    0
  );
  const lowStockCount = inventories.filter((i) => i.stockQty < i.minStockAlert).length;

  return {
    scope: isAll ? "all" : branchId,
    cashflow: {
      openingBalance: openingCashAndBank,
      cashBalance,
      bankBalance,
      cashInflows,
      cashOutflows,
      endingBalance: totalCashAndBank,
    },
    profitAndLoss: {
      revenue,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
    },
    balanceSummary: {
      inventoryValuation,
      inventoryLedgerBalance,
      accountsPayable,
      totalSkuCount: inventories.length,
      lowStockCount,
    },
    trialBalance: {
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
    },
    journals,
  };
}
