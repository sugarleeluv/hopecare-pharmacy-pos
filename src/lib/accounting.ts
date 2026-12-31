import crypto from "node:crypto";
import { Prisma, type Account } from "@prisma/client";
import { prisma } from "./prisma";
import type {
  AccountCategory,
  JournalReferenceType,
  NormalBalance,
  StockMovementType,
} from "@/types/hopecare";

export interface CoaAccountSeed {
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  isSystem: boolean;
  isContra: boolean;
}

export const STANDARD_COA: readonly CoaAccountSeed[] = [
  { code: "1-101", name: "Kas", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "1-102", name: "Bank", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "1-104", name: "Persediaan Obat & Alkes", category: "ASET", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "2-101", name: "Utang Dagang PBF", category: "KEWAJIBAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "2-102", name: "Utang PPN 11%", category: "KEWAJIBAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "3-101", name: "Modal", category: "EKUITAS", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "3-102", name: "Prive", category: "EKUITAS", normalBalance: "DEBIT", isSystem: true, isContra: true },
  { code: "4-101", name: "Pendapatan Penjualan", category: "PENDAPATAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "4-102", name: "Diskon Penjualan", category: "PENDAPATAN", normalBalance: "DEBIT", isSystem: true, isContra: true },
  { code: "4-201", name: "Pendapatan Lain-lain", category: "PENDAPATAN", normalBalance: "CREDIT", isSystem: true, isContra: false },
  { code: "5-101", name: "Harga Pokok Penjualan / HPP", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "5-201", name: "Beban Operasional", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
  { code: "5-209", name: "Selisih Kas", category: "BEBAN", normalBalance: "DEBIT", isSystem: true, isContra: false },
] as const;

export const COA: Record<string, CoaAccountSeed> = Object.fromEntries(
  STANDARD_COA.map((acc) => [acc.code, acc])
);

export type CoaCode = (typeof STANDARD_COA)[number]["code"];

export function getPaymentAccountCode(paymentMethod: string): CoaCode {
  const normalized = paymentMethod.trim().toLowerCase();
  switch (normalized) {
    case "cash":
    case "cash_pos":
    case "cash_counter":
    case "kas":
    case "tunai":
      return "1-101";
    case "credit":
    case "receivable":
    case "piutang":
      return "1-103";
    case "utang":
    case "kredit_pbf":
      return "2-101";
    default:
      return "1-102";
  }
}

export function calculateSaleTax(
  subtotal: number,
  discountAmount = 0,
  applyTax = true
): number {
  if (!applyTax) return 0;
  const dpp = Math.max(0, subtotal - discountAmount);
  return Math.round(dpp * 0.11);
}

function getJakartaYearMonth(date: Date): { year: number; month: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getUTCFullYear());
  const month = Number(
    parts.find((p) => p.type === "month")?.value ?? date.getUTCMonth() + 1
  );
  return { year, month };
}

function generateEntryNumber(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

async function resolveAccountsByCode(
  tx: Prisma.TransactionClient,
  codes: string[],
  known?: Map<string, Account>
): Promise<Map<string, Account>> {
  const accountMap = new Map(known);
  const unknownCodes = Array.from(new Set(codes)).filter((code) => !accountMap.has(code));
  if (unknownCodes.length === 0) return accountMap;

  const existing = await tx.account.findMany({ where: { code: { in: unknownCodes } } });
  for (const account of existing) accountMap.set(account.code, account);

  for (const code of unknownCodes) {
    if (accountMap.has(code)) continue;
    const def = COA[code];
    if (!def) {
      throw new Error(`ACCOUNT_NOT_FOUND:Kode akun COA tidak dikenal: ${code}`);
    }
    const created = await tx.account.upsert({
      where: { code: def.code },
      update: {},
      create: {
        code: def.code,
        name: def.name,
        category: def.category,
        normalBalance: def.normalBalance,
      },
    });
    accountMap.set(created.code, created);
  }

  return accountMap;
}

async function findPeriodStatus(
  db: Prisma.TransactionClient,
  date: Date,
  branchId: string
): Promise<string | null> {
  const { year, month } = getJakartaYearMonth(date);
  const period = await db.accountingPeriod.findUnique({
    where: {
      year_month_branchId: {
        year,
        month,
        branchId,
      },
    },
    select: { status: true },
  });
  return period?.status ?? null;
}

function rejectClosedPeriod(status: string | null, date: Date) {
  if (status !== "CLOSED") return;
  const { year, month } = getJakartaYearMonth(date);
  const mm = String(month).padStart(2, "0");
  throw new Error(
    `PERIOD_CLOSED:Periode akuntansi ${mm}/${year} pada cabang ini sudah ditutup (CLOSED) dan tidak dapat menerima mutasi maupun koreksi.`
  );
}

/**
 * Tolak mutasi keuangan apabila periode akuntansi (tahun & bulan pada cabang)
 * sudah berstatus CLOSED — termasuk jurnal koreksi/penyesuaian.
 */
export async function assertPeriodOpen(
  tx: Prisma.TransactionClient,
  date: Date,
  branchId: string,
  _isCorrection = false
) {
  rejectClosedPeriod(await findPeriodStatus(tx, date, branchId), date);
}

export interface JournalContext {
  date: Date;
  periodStatus: string | null;
  accounts: Map<string, Account>;
}

/**
 * Membaca status periode & akun COA sebelum transaksi dibuka, supaya bisa paralel dengan
 * pembacaan lain dan transaksi tulisnya tetap pendek.
 */
export async function loadJournalContext(
  branchId: string,
  date = new Date()
): Promise<JournalContext> {
  const [periodStatus, accounts] = await Promise.all([
    findPeriodStatus(prisma, date, branchId),
    prisma.account.findMany({ where: { code: { in: STANDARD_COA.map((a) => a.code) } } }),
  ]);
  return { date, periodStatus, accounts: new Map(accounts.map((a) => [a.code, a])) };
}

export interface JournalLineInput {
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string | null;
}

export interface CreateBalancedJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  referenceType: JournalReferenceType;
  referenceId?: string | null;
  description: string;
  journalType?: "PJ" | "PB" | "OP" | "JU" | "JK";
  status?: "DRAFT" | "POSTED" | "REVERSED";
  isManual?: boolean;
  partnerId?: string | null;
  partnerName?: string | null;
  correctedJournalId?: string | null;
  isCorrection?: boolean;
  createdBy?: string | null;
  createdById?: string | null;
  postedById?: string | null;
  context?: JournalContext;
  lines: JournalLineInput[];
}

export function inferJournalType(
  referenceType: JournalReferenceType
): "PJ" | "PB" | "OP" | "JU" | "JK" {
  if (referenceType === "SALE" || referenceType === "RETURN") return "PJ";
  if (referenceType === "RESTOCK" || referenceType === "VENDOR_REFUND") return "PB";
  if (referenceType === "OPENING") return "JU";
  return "OP";
}

/**
 * Membuat JournalEntry + JournalLine secara atomik dengan validasi period guard
 * dan keseimbangan wajib SUM(debit) === SUM(credit) serta debit/credit >= 0.
 */
export async function createBalancedJournal(
  tx: Prisma.TransactionClient,
  payload: CreateBalancedJournalPayload
) {
  const entryDate = payload.date ?? new Date();
  const isCorrection = Boolean(payload.isCorrection);

  if (payload.context) {
    rejectClosedPeriod(payload.context.periodStatus, entryDate);
  } else {
    await assertPeriodOpen(tx, entryDate, payload.branchId, isCorrection);
  }

  if (!payload.lines || payload.lines.length < 2) {
    throw new Error(
      "JOURNAL_INVALID:Minimal diperlukan 2 baris akun (debit & kredit) untuk membuat jurnal."
    );
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of payload.lines) {
    if (!Number.isFinite(line.debit) || !Number.isFinite(line.credit)) {
      throw new Error("JOURNAL_INVALID:Nilai debit/kredit harus berupa angka valid.");
    }
    if (line.debit < 0 || line.credit < 0) {
      throw new Error("JOURNAL_NEGATIVE:Nilai debit dan kredit tidak boleh negatif.");
    }
    if (line.debit > 0 && line.credit > 0) {
      throw new Error(
        `JOURNAL_INVALID:Satu baris akun (${line.accountCode}) tidak boleh memiliki debit dan kredit sekaligus.`
      );
    }
    if (line.debit === 0 && line.credit === 0) {
      throw new Error(
        `JOURNAL_INVALID:Baris akun (${line.accountCode}) tidak boleh bernilai 0 pada debit maupun kredit.`
      );
    }
    totalDebit += Math.round(line.debit);
    totalCredit += Math.round(line.credit);
  }

  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new Error(
      `JOURNAL_UNBALANCED:Jurnal tidak seimbang (Total Debit: ${totalDebit}, Total Kredit: ${totalCredit}).`
    );
  }

  const accountMap = await resolveAccountsByCode(
    tx,
    payload.lines.map((l) => l.accountCode),
    payload.context?.accounts
  );

  const entryNumber =
    payload.entryNumber?.trim() || generateEntryNumber(payload.referenceType);
  const journalType = payload.journalType ?? inferJournalType(payload.referenceType);
  const status = payload.status ?? "POSTED";

  const entry = await tx.journalEntry.create({
    data: {
      entryNumber,
      date: entryDate,
      branchId: payload.branchId,
      referenceType: payload.referenceType,
      referenceId: payload.referenceId ?? null,
      description: payload.description,
      journalType,
      status,
      isManual: Boolean(payload.isManual),
      partnerId: payload.partnerId ?? null,
      partnerName: payload.partnerName ?? null,
      correctedJournalId: payload.correctedJournalId ?? null,
      postedAt: status === "POSTED" ? new Date() : null,
      postedBy: status === "POSTED" ? payload.createdBy ?? "Sistem" : null,
      postedById:
        status === "POSTED" ? payload.postedById ?? payload.createdById ?? null : null,
      isCorrection,
      createdBy: payload.createdBy ?? null,
      createdById: payload.createdById ?? null,
    },
  });

  const lines = await tx.journalLine.createManyAndReturn({
    data: payload.lines.map((line) => ({
      journalEntryId: entry.id,
      accountId: accountMap.get(line.accountCode)!.id,
      debit: Math.round(line.debit),
      credit: Math.round(line.credit),
      memo: line.memo ?? null,
    })),
  });

  // Dirakit dari data yang sudah ada, tanpa membaca ulang jurnal yang baru saja ditulis
  const accountById = new Map(Array.from(accountMap.values(), (a) => [a.id, a]));
  return {
    ...entry,
    lines: lines.map((line) => ({ ...line, account: accountById.get(line.accountId)! })),
  };
}

export interface RecordSaleJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  transactionId: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount?: number;
  taxAmount?: number;
  shippingRevenue?: number;
  applyTax?: boolean;
  totalAmount?: number;
  totalCogs: number;
  description?: string;
  createdBy?: string | null;
  createdById?: string | null;
  isCorrection?: boolean;
  context?: JournalContext;
}

export async function recordSaleJournal(
  tx: Prisma.TransactionClient,
  payload: RecordSaleJournalPayload
) {
  const discountAmount = Math.max(0, Math.round(payload.discountAmount ?? 0));
  const subtotal = Math.max(0, Math.round(payload.subtotal));
  const taxAmount =
    payload.taxAmount !== undefined
      ? Math.max(0, Math.round(payload.taxAmount))
      : calculateSaleTax(subtotal, discountAmount, Boolean(payload.applyTax));

  const computedTotal = Math.max(0, subtotal - discountAmount + taxAmount);
  const totalAmount =
    payload.totalAmount !== undefined
      ? Math.round(payload.totalAmount)
      : computedTotal;

  const settlementCode = getPaymentAccountCode(payload.paymentMethod);
  const lines: JournalLineInput[] = [];

  if (totalAmount > 0) {
    lines.push({
      accountCode: settlementCode,
      debit: totalAmount,
      credit: 0,
      memo: `Penerimaan ${payload.paymentMethod}`,
    });
  }

  if (discountAmount > 0) {
    lines.push({
      accountCode: "4-102",
      debit: discountAmount,
      credit: 0,
      memo: "Diskon penjualan",
    });
  }

  // Separate shipping/packaging revenue into 4-201 so 4-101 reflects pure product sales
  const revenueCredit = totalAmount + discountAmount - taxAmount;
  const shippingRevenue = Math.min(
    Math.max(0, Math.round(payload.shippingRevenue ?? 0)),
    Math.max(0, revenueCredit)
  );
  const productRevenueCredit = Math.max(0, revenueCredit - shippingRevenue);

  if (productRevenueCredit > 0) {
    lines.push({
      accountCode: "4-101",
      debit: 0,
      credit: productRevenueCredit,
      memo: "Pendapatan penjualan",
    });
  }

  if (shippingRevenue > 0) {
    lines.push({
      accountCode: "4-201",
      debit: 0,
      credit: shippingRevenue,
      memo: "Pendapatan pengiriman / ongkir",
    });
  }

  if (taxAmount > 0) {
    lines.push({
      accountCode: "2-102",
      debit: 0,
      credit: taxAmount,
      memo: "PPN keluaran 11%",
    });
  }

  const totalCogs = Math.max(0, Math.round(payload.totalCogs));
  if (totalCogs > 0) {
    lines.push(
      {
        accountCode: "5-101",
        debit: totalCogs,
        credit: 0,
        memo: "Harga pokok penjualan perpetual",
      },
      {
        accountCode: "1-104",
        debit: 0,
        credit: totalCogs,
        memo: "Pengurangan persediaan obat",
      }
    );
  }

  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "SALE",
    referenceId: payload.transactionId,
    description:
      payload.description ?? `Penjualan (${payload.paymentMethod.toUpperCase()})`,
    isCorrection: payload.isCorrection,
    createdBy: payload.createdBy,
    createdById: payload.createdById,
    context: payload.context,
    lines,
  });
}

export interface RecordSalesReturnJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  salesReturnId: string;
  transactionId: string;
  paymentMethod: string;
  returnNetAmount: number;
  taxReversed?: number;
  refundAmount: number;
  cogsReversed: number;
  reason?: string;
  createdBy?: string | null;
  createdById?: string | null;
}

export async function recordSalesReturnJournal(
  tx: Prisma.TransactionClient,
  payload: RecordSalesReturnJournalPayload
) {
  const returnNetAmount = Math.max(0, Math.round(payload.returnNetAmount));
  const taxReversed = Math.max(0, Math.round(payload.taxReversed ?? 0));
  const refundAmount = Math.max(0, Math.round(payload.refundAmount));
  const cogsReversed = Math.max(0, Math.round(payload.cogsReversed));
  const settlementCode = getPaymentAccountCode(payload.paymentMethod);

  const lines: JournalLineInput[] = [];

  if (returnNetAmount > 0) {
    lines.push({
      accountCode: "4-103",
      debit: returnNetAmount,
      credit: 0,
      memo: payload.reason ? `Retur: ${payload.reason}` : "Retur penjualan",
    });
  }

  if (taxReversed > 0) {
    lines.push({
      accountCode: "2-102",
      debit: taxReversed,
      credit: 0,
      memo: "Pembalikan PPN keluaran retur",
    });
  }

  if (refundAmount > 0) {
    lines.push({
      accountCode: settlementCode,
      debit: 0,
      credit: refundAmount,
      memo: `Refund / pengurangan piutang (${payload.paymentMethod})`,
    });
  }

  if (cogsReversed > 0) {
    lines.push(
      {
        accountCode: "1-104",
        debit: cogsReversed,
        credit: 0,
        memo: "Pengembalian persediaan retur penjualan",
      },
      {
        accountCode: "5-101",
        debit: 0,
        credit: cogsReversed,
        memo: "Pembalikan HPP retur penjualan",
      }
    );
  }

  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "RETURN",
    referenceId: payload.salesReturnId,
    description: payload.reason
      ? `Retur Penjualan (${payload.transactionId}): ${payload.reason}`
      : `Retur Penjualan (${payload.transactionId})`,
    createdBy: payload.createdBy,
    createdById: payload.createdById,
    lines,
  });
}

export interface RecordShiftVarianceJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  shiftId: string;
  cashierName: string;
  expectedCash: number;
  actualCash: number;
  createdBy?: string | null;
  createdById?: string | null;
}

export async function recordShiftVarianceJournal(
  tx: Prisma.TransactionClient,
  payload: RecordShiftVarianceJournalPayload
) {
  const diff = Math.round(payload.actualCash) - Math.round(payload.expectedCash);
  if (diff === 0) return null;

  const absDiff = Math.abs(diff);
  const isShortage = diff < 0;

  const lines: JournalLineInput[] = isShortage
    ? [
        {
          accountCode: "5-209",
          debit: absDiff,
          credit: 0,
          memo: `Selisih kurang kas shift ${payload.cashierName}`,
        },
        {
          accountCode: "1-101",
          debit: 0,
          credit: absDiff,
          memo: "Penyesuaian kas laci kurang",
        },
      ]
    : [
        {
          accountCode: "1-101",
          debit: absDiff,
          credit: 0,
          memo: `Selisih lebih kas shift ${payload.cashierName}`,
        },
        {
          accountCode: "5-209",
          debit: 0,
          credit: absDiff,
          memo: "Penyesuaian kas laci lebih",
        },
      ];

  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "SHIFT_VARIANCE",
    referenceId: payload.shiftId,
    status: "DRAFT",
    description: isShortage
      ? `Selisih Kurang Tutup Shift Kasir (${payload.cashierName})`
      : `Selisih Lebih Tutup Shift Kasir (${payload.cashierName})`,
    createdBy: payload.createdBy ?? payload.cashierName,
    createdById: payload.createdById ?? null,
    lines,
  });
}

export interface RecordCreditPaymentJournalPayload {
  entryNumber?: string;
  date?: Date;
  branchId: string;
  receivablePaymentId: string;
  clientName: string;
  paymentMethod: string;
  amount: number;
  createdBy?: string | null;
  createdById?: string | null;
}

export async function recordCreditPaymentJournal(
  tx: Prisma.TransactionClient,
  payload: RecordCreditPaymentJournalPayload
) {
  const amount = Math.round(payload.amount);
  const settlementCode =
    getPaymentAccountCode(payload.paymentMethod) === "1-101" ? "1-101" : "1-102";

  return createBalancedJournal(tx, {
    entryNumber: payload.entryNumber,
    date: payload.date,
    branchId: payload.branchId,
    referenceType: "CREDIT_PAYMENT",
    referenceId: payload.receivablePaymentId,
    description: `Pelunasan Piutang Usaha - ${payload.clientName}`,
    createdBy: payload.createdBy,
    createdById: payload.createdById,
    lines: [
      {
        accountCode: settlementCode,
        debit: amount,
        credit: 0,
        memo: `Penerimaan pembayaran piutang (${payload.paymentMethod})`,
      },
      {
        accountCode: "1-103",
        debit: 0,
        credit: amount,
        memo: `Pengurangan piutang ${payload.clientName}`,
      },
    ],
  });
}

export interface RecordStockMovementPayload {
  branchId: string;
  productId: string;
  type: StockMovementType;
  qtyIn?: number;
  qtyOut?: number;
  unitCost: number;
  referenceId?: string | null;
  notes?: string | null;
  skipInventoryUpdate?: boolean;
}

/**
 * Mengubah stok cabang secara atomik (jika skipInventoryUpdate != true)
 * dan mencatat mutasi kartu stok (StockMovement) dengan balanceAfter akurat.
 */
export async function recordStockMovement(
  tx: Prisma.TransactionClient,
  payload: RecordStockMovementPayload
) {
  const qtyIn = Math.max(0, Math.round(payload.qtyIn ?? 0));
  const qtyOut = Math.max(0, Math.round(payload.qtyOut ?? 0));

  if (qtyIn === 0 && qtyOut === 0) {
    throw new Error("STOCK_ERROR:Mutasi kartu stok harus memiliki qtyIn atau qtyOut > 0.");
  }

  if (!payload.skipInventoryUpdate) {
    if (qtyOut > 0) {
      const dec = await tx.branchInventory.updateMany({
        where: {
          branchId: payload.branchId,
          productId: payload.productId,
          stockQty: { gte: qtyOut },
        },
        data: {
          stockQty: { decrement: qtyOut },
        },
      });
      if (dec.count === 0) {
        throw new Error("STOCK_ERROR:Stok cabang tidak mencukupi untuk pengurangan stok.");
      }
    }

    if (qtyIn > 0) {
      const inc = await tx.branchInventory.updateMany({
        where: {
          branchId: payload.branchId,
          productId: payload.productId,
        },
        data: {
          stockQty: { increment: qtyIn },
        },
      });
      if (inc.count === 0) {
        throw new Error("STOCK_ERROR:Baris inventori cabang tidak ditemukan.");
      }
    }
  }

  const currentInv = await tx.branchInventory.findUnique({
    where: {
      branchId_productId: {
        branchId: payload.branchId,
        productId: payload.productId,
      },
    },
    select: { stockQty: true },
  });

  if (!currentInv) {
    throw new Error("STOCK_ERROR:Inventori cabang tidak ditemukan untuk mencatat kartu stok.");
  }

  return tx.stockMovement.create({
    data: {
      branchId: payload.branchId,
      productId: payload.productId,
      type: payload.type,
      qtyIn,
      qtyOut,
      unitCost: Math.max(0, Math.round(payload.unitCost)),
      balanceAfter: currentInv.stockQty,
      referenceId: payload.referenceId ?? null,
      notes: payload.notes ?? null,
    },
  });
}

/**
 * Memotong stok seluruh obat dalam satu penjualan dan mencatat kartu stoknya dengan satu perintah
 * SQL, berapa pun jumlah obatnya. Baris stok dikunci berurutan agar dua kasir yang menjual obat
 * yang sama tidak saling mengunci (deadlock).
 *
 * Mengembalikan productId yang berhasil dipotong. Produk yang tidak ada di hasilnya berarti
 * stoknya tidak cukup, dan pemanggil wajib membatalkan transaksi.
 */
export async function deductSaleStock(
  tx: Prisma.TransactionClient,
  payload: {
    branchId: string;
    referenceId: string;
    notes: string;
    items: Array<{ productId: string; qty: number; unitCost: number }>;
  }
): Promise<Set<string>> {
  const { branchId, referenceId, notes, items } = payload;
  const rows = await tx.$queryRaw<Array<{ product_id: string }>>`
    WITH item AS (
      SELECT * FROM unnest(
        ${items.map((i) => i.productId)}::text[],
        ${items.map((i) => i.qty)}::int[],
        ${items.map((i) => Math.max(0, Math.round(i.unitCost)))}::int[]
      ) AS t(product_id, qty, unit_cost)
    ),
    locked AS (
      SELECT inv.id, item.qty, item.unit_cost
      FROM branch_inventories inv
      JOIN item ON item.product_id = inv.product_id
      WHERE inv.branch_id = ${branchId}
      ORDER BY inv.id
      FOR UPDATE OF inv
    ),
    deducted AS (
      UPDATE branch_inventories inv
      SET stock_qty = inv.stock_qty - locked.qty, updated_at = now() AT TIME ZONE 'UTC'
      FROM locked
      WHERE inv.id = locked.id AND inv.stock_qty >= locked.qty
      RETURNING inv.product_id, inv.stock_qty, locked.qty, locked.unit_cost
    )
    INSERT INTO stock_movements
      (id, branch_id, product_id, type, qty_out, unit_cost, balance_after, reference_id, notes, created_at)
    SELECT gen_random_uuid()::text, ${branchId}, product_id, 'SALE', qty, unit_cost, stock_qty,
      ${referenceId}, ${notes}, now() AT TIME ZONE 'UTC'
    FROM deducted
    RETURNING product_id
  `;
  return new Set(rows.map((r) => r.product_id));
}

// ============================================================================
// BACKWARD-COMPATIBLE WRAPPERS FOR EXISTING API ROUTES
// ============================================================================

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
    discountAmount?: number;
    taxAmount?: number;
    descriptionPrefix: string;
    createdBy?: string | null;
    createdById?: string | null;
    context?: JournalContext;
  }
) {
  const cashOrBankCode = getPaymentAccountCode(params.paymentMethod);
  const cashOrBankName = COA[cashOrBankCode].name;
  const now = params.context?.date ?? new Date();

  const subtotalFromParams =
    params.productRevenue +
    (params.discountAmount ?? 0) +
    params.shippingAndPackagingRevenue -
    (params.taxAmount ?? 0);

  await recordSaleJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    transactionId: params.transactionId,
    paymentMethod: params.paymentMethod,
    subtotal: Math.max(params.totalSales, subtotalFromParams),
    discountAmount: params.discountAmount ?? 0,
    taxAmount: params.taxAmount ?? 0,
    shippingRevenue: params.shippingAndPackagingRevenue,
    totalAmount: params.totalSales,
    totalCogs: params.totalHpp,
    description: `${params.descriptionPrefix} (${params.journalRef})`,
    createdBy: params.createdBy,
    createdById: params.createdById,
    context: params.context,
  });

  // Legacy AccountingJournal mirror preserved for existing [id]/route.ts & audit trail compatibility
  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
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

  const discountAmt = Math.max(0, Math.round(params.discountAmount ?? 0));
  const taxAmt = Math.max(0, Math.round(params.taxAmount ?? 0));

  if (discountAmt > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-102",
      accountName: COA["4-102"].name,
      debit: discountAmt,
      credit: 0,
      description: `Diskon Penjualan (${params.journalRef})`,
      entryType: "sales",
    });
  }

  const totalRevenueCredit =
    params.productRevenue + discountAmt + params.shippingAndPackagingRevenue;
  if (totalRevenueCredit > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "4-101",
      accountName: COA["4-101"].name,
      debit: 0,
      credit: totalRevenueCredit,
      description: `Pendapatan Penjualan ${params.journalRef}`,
      entryType: "sales",
    });
  }

  if (taxAmt > 0) {
    legacyEntries.push({
      journalRef: params.journalRef,
      branchId: params.branchId,
      transactionId: params.transactionId,
      entryDate: now,
      accountCode: "2-102",
      accountName: COA["2-102"].name,
      debit: 0,
      credit: taxAmt,
      description: `Utang PPN Keluaran 11% (${params.journalRef})`,
      entryType: "sales",
    });
  }

  legacyEntries.push(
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
      accountCode: "1-104",
      accountName: COA["1-104"].name,
      debit: 0,
      credit: params.totalHpp,
      description: `Pengurangan Persediaan Obat (${params.journalRef})`,
      entryType: "cogs",
    }
  );

  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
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
    createdBy?: string | null;
    createdById?: string | null;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentMethod);
  const now = new Date();
  const creditDesc =
    params.paymentMethod === "utang"
      ? `Utang Usaha Faktur PBF ${params.supplierName} (${params.journalRef})`
      : `Pembayaran Restock PBF ${params.supplierName} (${params.journalRef})`;

  await createBalancedJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    referenceType: "RESTOCK",
    referenceId: params.journalRef,
    description: `Restock ${params.qty} unit ${params.productName} dari ${params.supplierName}`,
    createdBy: params.createdBy,
    createdById: params.createdById,
    lines: [
      {
        accountCode: "1-104",
        debit: params.totalCost,
        credit: 0,
        memo: `Persediaan masuk (${params.qty} unit)`,
      },
      {
        accountCode: creditCode,
        debit: 0,
        credit: params.totalCost,
        memo: creditDesc,
      },
    ],
  });

  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "1-104",
      accountName: COA["1-104"].name,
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
      description: creditDesc,
      entryType: "restock",
    },
  ];

  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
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
    createdBy?: string | null;
    createdById?: string | null;
  }
) {
  const creditCode = getPaymentAccountCode(params.paymentSource);
  const now = new Date();
  const detail = params.notes ? `${params.category} - ${params.notes}` : params.category;

  await createBalancedJournal(tx, {
    entryNumber: params.journalRef,
    date: now,
    branchId: params.branchId,
    referenceType: "EXPENSE",
    referenceId: params.journalRef,
    description: `Beban Operasional: ${detail}`,
    createdBy: params.createdBy,
    createdById: params.createdById,
    lines: [
      {
        accountCode: "5-201",
        debit: params.amount,
        credit: 0,
        memo: detail,
      },
      {
        accountCode: creditCode,
        debit: 0,
        credit: params.amount,
        memo: `Pembayaran ${params.paymentSource === "kas" ? "Kas" : "Bank"}`,
      },
    ],
  });

  const legacyEntries: Prisma.AccountingJournalCreateManyInput[] = [
    {
      journalRef: params.journalRef,
      branchId: params.branchId,
      entryDate: now,
      accountCode: "5-201",
      accountName: COA["5-201"].name,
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

  await tx.accountingJournal.createMany({ data: legacyEntries });
  return legacyEntries;
}

export async function postVendorRefundJournal(
  tx: Prisma.TransactionClient,
  params: {
    refundRef: string;
    branchId: string;
    paymentMethod: "kas" | "bank" | "utang";
    refundAmount: number;
    productName: string;
    qty: number;
    supplierName: string;
    reason: string;
    reviewedBy?: string;
    createdById?: string | null;
  }
) {
  const debitCode = getPaymentAccountCode(params.paymentMethod);
  const now = new Date();
  const debitDesc =
    params.paymentMethod === "utang"
      ? `Pengurangan Utang Usaha PBF ${params.supplierName} (${params.refundRef})`
      : `Pengembalian Dana Vendor ${params.supplierName} (${params.refundRef})`;

  const entry = await createBalancedJournal(tx, {
    entryNumber: params.refundRef,
    date: now,
    branchId: params.branchId,
    referenceType: "VENDOR_REFUND",
    referenceId: params.refundRef,
    description: `Retur Pembelian Vendor ${params.qty} unit ${params.productName} ke ${params.supplierName}: ${params.reason}`,
    createdBy: params.reviewedBy,
    createdById: params.createdById,
    lines: [
      {
        accountCode: debitCode,
        debit: params.refundAmount,
        credit: 0,
        memo: debitDesc,
      },
      {
        accountCode: "1-104",
        debit: 0,
        credit: params.refundAmount,
        memo: `Persediaan keluar retur vendor (${params.qty} unit)`,
      },
    ],
  });

  await tx.accountingJournal.createMany({
    data: [
      {
        journalRef: params.refundRef,
        branchId: params.branchId,
        entryDate: now,
        accountCode: debitCode,
        accountName: COA[debitCode].name,
        debit: params.refundAmount,
        credit: 0,
        description: debitDesc,
        entryType: "vendor_refund",
      },
      {
        journalRef: params.refundRef,
        branchId: params.branchId,
        entryDate: now,
        accountCode: "1-104",
        accountName: COA["1-104"].name,
        debit: 0,
        credit: params.refundAmount,
        description: `Retur Pembelian Vendor ${params.qty} unit ${params.productName}`,
        entryType: "vendor_refund",
      },
    ],
  });

  return entry;
}

function mapReferenceTypeToLegacyEntryType(referenceType: string, accountCode: string): string {
  if (referenceType === "OPENING") return "opening";
  if (referenceType === "RESTOCK") return "restock";
  if (referenceType === "EXPENSE" || referenceType === "SHIFT_VARIANCE") return "expense";
  if (referenceType === "RETURN" || referenceType === "CORRECTION") return "reversal";
  if (referenceType === "SALE") {
    return accountCode === "5-101" || accountCode === "1-104" ? "cogs" : "sales";
  }
  return "sales";
}

export async function computeFinancialReports(branchId?: string | null) {
  const isAll = !branchId || branchId === "all";
  const branchWhere = isAll ? {} : { branchId };

  const [journalEntries, inventories] = await Promise.all([
    prisma.journalEntry.findMany({
      where: {
        ...branchWhere,
        status: { in: ["POSTED", "REVERSED"] },
      },
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        lines: {
          include: { account: true },
        },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
    prisma.branchInventory.findMany({
      where: branchWhere,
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

  let grossRevenue = 0;
  let salesDiscount = 0;
  let salesReturn = 0;
  let cogs = 0;
  let operatingExpenses = 0;
  let accountsPayable = 0;
  let accountsReceivable = 0;
  let taxPayable = 0;
  let inventoryLedgerBalance = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  const flattenedJournals: Array<{
    id: string;
    journalRef: string;
    branchId: string;
    entryDate: Date;
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    description: string;
    entryType: string;
    branch: { code: string; shortName: string };
  }> = [];

  for (const entry of journalEntries) {
    for (const line of entry.lines) {
      const code = line.account.code;
      totalDebit += line.debit;
      totalCredit += line.credit;

      if (code === "1-101") {
        cashDebit += line.debit;
        cashCredit += line.credit;
        if (entry.referenceType === "OPENING") {
          openingCashAndBank += line.debit - line.credit;
        } else if (
          entry.referenceType === "SALE" ||
          entry.referenceType === "CREDIT_PAYMENT"
        ) {
          cashInflows += line.debit;
        } else {
          cashOutflows += line.credit;
        }
      } else if (code === "1-102") {
        bankDebit += line.debit;
        bankCredit += line.credit;
        if (entry.referenceType === "OPENING") {
          openingCashAndBank += line.debit - line.credit;
        } else if (
          entry.referenceType === "SALE" ||
          entry.referenceType === "CREDIT_PAYMENT"
        ) {
          cashInflows += line.debit;
        } else {
          cashOutflows += line.credit;
        }
      } else if (code === "1-103") {
        accountsReceivable += line.debit - line.credit;
      } else if (code === "1-104") {
        inventoryLedgerBalance += line.debit - line.credit;
      } else if (code === "2-101") {
        accountsPayable += line.credit - line.debit;
      } else if (code === "2-102") {
        taxPayable += line.credit - line.debit;
      } else if (code === "4-101") {
        grossRevenue += line.credit - line.debit;
      } else if (code === "4-201") {
        grossRevenue += line.credit - line.debit;
      } else if (code === "4-102") {
        salesDiscount += line.debit - line.credit;
      } else if (code === "4-103") {
        salesReturn += line.debit - line.credit;
      } else if (code === "5-101") {
        cogs += line.debit - line.credit;
      } else if (code === "5-201" || code === "5-209" || code === "6-101") {
        operatingExpenses += line.debit - line.credit;
      }

      flattenedJournals.push({
        id: line.id,
        journalRef: entry.entryNumber,
        branchId: entry.branchId,
        entryDate: entry.date,
        accountCode: code,
        accountName: line.account.name,
        debit: line.debit,
        credit: line.credit,
        description: line.memo ? `${entry.description} — ${line.memo}` : entry.description,
        entryType: mapReferenceTypeToLegacyEntryType(entry.referenceType, code),
        branch: {
          code: entry.branch.code,
          shortName: entry.branch.shortName,
        },
      });
    }
  }

  const cashBalance = cashDebit - cashCredit;
  const bankBalance = bankDebit - bankCredit;
  const totalCashAndBank = cashBalance + bankBalance;
  const netRevenue = grossRevenue - salesDiscount - salesReturn;
  const grossProfit = netRevenue - cogs;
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
      grossRevenue,
      salesDiscount,
      salesReturn,
      revenue: netRevenue,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
    },
    balanceSummary: {
      inventoryValuation,
      inventoryLedgerBalance,
      accountsPayable,
      accountsReceivable,
      taxPayable,
      totalSkuCount: inventories.length,
      lowStockCount,
    },
    trialBalance: {
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
    },
    journals: flattenedJournals,
  };
}
