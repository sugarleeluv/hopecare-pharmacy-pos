import { db, dbCalls, fakePrisma, resetFakes } from "./setup";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { Prisma } from "@prisma/client";
import * as acc from "@/lib/accounting";
import { generateChatbotResponse } from "@/lib/chatbot";
import { hydrateMessagesForBranch, type ChatRecommendationItemDTO } from "@/lib/consultation-hydration";
import { computeShiftCashBreakdown } from "@/lib/shifts";

const tx = fakePrisma as unknown as Prisma.TransactionClient;
type Line = { accountId: string; debit: number; credit: number };
let lines: Line[] = [];
let legacy: Line[] = [];
const total = (rows: Line[], side: "debit" | "credit") => rows.reduce((s, r) => s + r[side], 0);
const amount = (code: string) => lines.filter((l) => l.accountId === code).reduce((s, l) => s + l.debit - l.credit, 0);

beforeEach(() => {
  resetFakes();
  lines = [];
  legacy = [];
  db["accountingPeriod.findUnique"] = () => null;
  db["account.findMany"] = ({ where }) => where.code.in.filter((c: string) => acc.COA[c]).map((c: string) => ({ ...acc.COA[c], id: c }));
  db["journalEntry.create"] = ({ data }) => ({ id: "j1", ...data });
  db["journalLine.createManyAndReturn"] = ({ data }) => (lines = data);
  db["accountingJournal.createMany"] = ({ data }) => (legacy = data);
});

const manual = (rows: Array<[string, number, number]>) =>
  acc.createBalancedJournal(tx, {
    branchId: "b1", referenceType: "EXPENSE", description: "uji",
    lines: rows.map(([accountCode, debit, credit]) => ({ accountCode, debit, credit })),
  });
const sale = (over: Partial<Parameters<typeof acc.postSalePerpetualJournals>[1]> = {}) =>
  acc.postSalePerpetualJournals(tx, {
    journalRef: "INV", branchId: "b1", transactionId: "t1", paymentMethod: "CASH", productRevenue: 90000,
    shippingAndPackagingRevenue: 0, totalSales: 90000, totalHpp: 60000, discountAmount: 10000, descriptionPrefix: "Uji", ...over,
  });

describe("jurnal", () => {
  it("menolak jurnal yang tidak sah", async () => {
    await assert.rejects(manual([["1-101", 10, 0]]), /JOURNAL_INVALID/);
    await assert.rejects(manual([["1-101", 10, 0], ["4-101", 0, 9]]), /JOURNAL_UNBALANCED/);
    await assert.rejects(manual([["1-101", -10, 0], ["4-101", 0, -10]]), /JOURNAL_NEGATIVE/);
    await assert.rejects(manual([["1-101", 5, 5], ["4-101", 0, 0]]), /JOURNAL_INVALID/);
    await assert.rejects(manual([["1-101", NaN, 0], ["4-101", 0, 1]]), /JOURNAL_INVALID/);
    await assert.rejects(manual([["9-999", 10, 0], ["4-101", 0, 10]]), /ACCOUNT_NOT_FOUND/);
    assert.ok(!dbCalls.includes("journalEntry.create"));
  });
  it("mengembalikan baris beserta akunnya", async () => {
    const j = await manual([["5-201", 10, 0], ["1-101", 0, 10]]);
    assert.deepEqual(j.lines.map((l) => l.account.name), ["Beban Operasional", "Kas"]);
  });
  it("menolak periode tertutup memakai bulan WIB", async () => {
    let asked: { month: number; year: number } | undefined;
    db["accountingPeriod.findUnique"] = ({ where }) => ((asked = where.year_month_branchId), { status: "CLOSED" });
    await assert.rejects(acc.assertPeriodOpen(tx, new Date("2026-12-31T18:00:00Z"), "b1"), /PERIOD_CLOSED:.*01\/2027/);
    assert.deepEqual([asked?.year, asked?.month], [2027, 1]);
  });
  it("memakai konteks tanpa membaca ulang database", async () => {
    const context = await acc.loadJournalContext("b1");
    dbCalls.length = 0;
    await sale({ context });
    assert.deepEqual(dbCalls, ["journalEntry.create", "journalLine.createManyAndReturn", "accountingJournal.createMany"]);
    await assert.rejects(sale({ context: { ...context, periodStatus: "CLOSED" } }), /PERIOD_CLOSED/);
  });
  it("menjurnal penjualan tunai dengan diskon", async () => {
    await sale();
    assert.deepEqual([amount("1-101"), amount("4-102"), amount("4-101"), amount("5-101"), amount("1-104")], [90000, 10000, -100000, 60000, -60000]);
    assert.equal(total(legacy, "debit"), total(legacy, "credit"));
  });
  it("memisahkan ongkir dan PPN pada penjualan QRIS", async () => {
    await sale({ paymentMethod: "QRIS", productRevenue: 100000, discountAmount: 0, taxAmount: 11000, shippingAndPackagingRevenue: 10000, totalSales: 121000 });
    assert.deepEqual([amount("1-102"), amount("4-101"), amount("4-201"), amount("2-102")], [121000, -100000, -10000, -11000]);
    assert.equal(total(legacy, "debit"), total(legacy, "credit"));
  });
  it("tetap seimbang saat diskon 100%", async () => {
    await sale({ productRevenue: 0, totalSales: 0, discountAmount: 100000 });
    assert.equal(total(lines, "debit"), total(lines, "credit"));
  });
  it("menjurnal restock, beban, refund vendor, dan selisih kas", async () => {
    const base = { branchId: "b1", productName: "X", qty: 2, supplierName: "PBF" };
    await acc.postRestockPerpetualJournals(tx, { ...base, journalRef: "R", paymentMethod: "utang", totalCost: 500 });
    assert.deepEqual([amount("1-104"), amount("2-101")], [500, -500]);
    await acc.postOperationalExpenseJournals(tx, { journalRef: "E", branchId: "b1", paymentSource: "bank", amount: 70, category: "Listrik" });
    assert.deepEqual([amount("5-201"), amount("1-102")], [70, -70]);
    await acc.postVendorRefundJournal(tx, { ...base, refundRef: "V", paymentMethod: "kas", refundAmount: 30, reason: "rusak" });
    assert.deepEqual([amount("1-101"), amount("1-104")], [30, -30]);
    const shift = { branchId: "b1", shiftId: "s", cashierName: "A", expectedCash: 100 };
    await acc.recordShiftVarianceJournal(tx, { ...shift, actualCash: 80 });
    assert.deepEqual([amount("5-209"), amount("1-101")], [20, -20]);
    await acc.recordShiftVarianceJournal(tx, { ...shift, actualCash: 130 });
    assert.deepEqual([amount("5-209"), amount("1-101")], [-30, 30]);
    assert.equal(await acc.recordShiftVarianceJournal(tx, { ...shift, actualCash: 100 }), null);
  });
  it("menghitung PPN dan tipe jurnal", () => {
    assert.deepEqual([acc.calculateSaleTax(100000, 10000), acc.calculateSaleTax(100000, 0, false), acc.calculateSaleTax(100, 500)], [9900, 0, 0]);
    assert.equal(acc.inferJournalType("SALE"), "PJ");
    assert.equal(acc.inferJournalType("RESTOCK"), "PB");
  });
});

describe("stok", () => {
  it("mencatat saldo akhir dan menolak stok kurang", async () => {
    db["branchInventory.updateMany"] = () => ({ count: 1 });
    db["branchInventory.findUnique"] = () => ({ stockQty: 7 });
    db["stockMovement.create"] = ({ data }) => data;
    const move = { branchId: "b1", productId: "p", type: "SALE" as const, unitCost: 10 };
    assert.equal((await acc.recordStockMovement(tx, { ...move, qtyOut: 3 })).balanceAfter, 7);
    await assert.rejects(acc.recordStockMovement(tx, move), /STOCK_ERROR/);
    db["branchInventory.updateMany"] = () => ({ count: 0 });
    await assert.rejects(acc.recordStockMovement(tx, { ...move, qtyOut: 3 }), /STOCK_ERROR/);
  });
  it("memotong seluruh keranjang dalam satu query", async () => {
    db["$queryRaw"] = () => [{ product_id: "a" }];
    const items = ["a", "b"].map((productId) => ({ productId, qty: 1, unitCost: 5 }));
    const done = await acc.deductSaleStock(tx, { branchId: "b1", referenceId: "R", notes: "", items });
    assert.deepEqual([...done], ["a"]);
    assert.equal(dbCalls.length, 1);
  });
});

it("kas shift memperhitungkan semua arus tunai", async () => {
  const line = (referenceType: string, debit: number, credit: number) => ({ debit, credit, journalEntry: { referenceType } });
  db["journalLine.findMany"] = () => [line("SALE", 500, 0), line("RETURN", 0, 50), line("CREDIT_PAYMENT", 70, 0), line("RESTOCK", 0, 100), line("CORRECTION", 0, 20)];
  assert.equal((await computeShiftCashBreakdown("b1", new Date(), null, 1000)).expectedCash, 1000 + 500 - 50 + 70 - 100 - 20);
});

it("laporan keuangan menjumlahkan jurnal dengan benar", async () => {
  const l = (code: string, debit: number, credit: number) => ({ id: code, debit, credit, memo: null, account: { code, name: code } });
  db["journalEntry.findMany"] = () => [{
    id: "j", entryNumber: "J", branchId: "b1", date: new Date(), description: "", referenceType: "SALE", branch: { code: "S", shortName: "S" },
    lines: [l("1-101", 90, 0), l("4-102", 10, 0), l("4-101", 0, 100), l("5-101", 60, 0), l("1-104", 0, 60)],
  }];
  db["branchInventory.findMany"] = () => [{ stockQty: 2, buyPriceHpp: 30, minStockAlert: 5 }];
  const r = await acc.computeFinancialReports("b1");
  assert.deepEqual([r.profitAndLoss.revenue, r.profitAndLoss.netProfit, r.cashflow.cashBalance], [90, 30, 90]);
  assert.equal(r.trialBalance.isBalanced, true);
  assert.deepEqual([r.balanceSummary.inventoryValuation, r.balanceSummary.lowStockCount], [60, 1]);
});

describe("chat", () => {
  const p = { id: "p", sku: "S", name: "Paracetamol", brand: "B", unit: "Strip", category: "Demam", drugClassification: "bebas", symptomTags: '["demam"]', imageUrl: null };
  beforeEach(() => {
    db["branch.findUnique"] = () => ({ shortName: "SMG", openTime: "08:00", closeTime: "21:00", isCurrentlyOpen: true, pharmacistName: "Nadia" });
    db["branchInventory.findMany"] = () => [{ productId: "p", product: p, sellPrice: 5000, stockQty: 3 }];
  });
  it("chatbot mengarahkan obat resep ke apoteker", async () => {
    const r = await generateChatbotResponse("b1", "mau beli amoxicillin");
    assert.deepEqual([r.suggestHandover, r.recommendedProducts.length], [true, 0]);
  });
  it("chatbot merekomendasikan obat bebas dan menjawab jam buka", async () => {
    assert.equal((await generateChatbotResponse("b1", "saya demam")).recommendedProducts[0].sku, "S");
    assert.match((await generateChatbotResponse("b1", "jam buka?")).replyText, /08:00 - 21:00/);
    assert.equal((await generateChatbotResponse("b1", "zzz")).suggestHandover, true);
  });
  it("pesan memakai harga terbaru, atau snapshot bila produk hilang", async () => {
    const msg = { id: "m", consultationId: "c", sender: "pharmacist", content: "", isRxApproved: false, signaNote: null, attachmentUrl: null, createdAt: "", recommendedProductId: "p" };
    const item = (productId: string) => ({ id: productId, productId, snapshotName: "Lama", snapshotPrice: 1, qty: 1, note: null });
    const [r] = await hydrateMessagesForBranch("b1", [{ ...msg, recommendationItems: [item("p"), item("hilang")] }]);
    assert.equal(r.recommendedProduct?.sellPrice, 5000);
    assert.deepEqual((r.recommendationItems as ChatRecommendationItemDTO[]).map((i) => [i.name, i.sellPrice, i.stockQty]), [["Paracetamol", 5000, 3], ["Lama", 1, 0]]);
  });
});
