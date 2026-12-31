import { db, dbCalls, resetFakes } from "./setup";
import { loginAs } from "./helpers";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { COA } from "@/lib/accounting";
import { GET as getProducts } from "@/app/api/products/route";
import { POST as postTransaction } from "@/app/api/transactions/route";

beforeEach(resetFakes);

const request = (method: string, url = "http://x/api", body: unknown = {}) =>
  new NextRequest(url, {
    method,
    ...(method === "GET" ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });

// --- Setiap rute API wajib menolak pengunjung tanpa login, kecuali yang terdaftar publik di sini ---
const PUBLIC = new Set([
  "GET auth/google", "GET auth/google/callback", "POST auth/login", "POST auth/logout", "GET auth/me", "POST auth/register",
  "GET branches", "GET health", "GET products", "GET products/[id]/alternatives",
  "POST security-logs", // log login gagal dicatat sebelum ada sesi; dibatasi rate limit
]);
const root = path.join(__dirname, "../src/app/api");
type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
const handlers = (fs.readdirSync(root, { recursive: true }) as string[])
  .filter((f) => path.basename(f) === "route.ts")
  .flatMap((f) => {
    const route = path.dirname(f).replaceAll("\\", "/");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(path.join(root, f)) as Record<string, Handler>;
    return ["GET", "POST", "PUT", "PATCH", "DELETE"]
      .filter((m) => typeof mod[m] === "function")
      .map((method) => ({ name: `${method} ${route}`, method, run: mod[method] }));
  });
// Beberapa rute memvalidasi isi permintaan sebelum mengecek login, jadi isinya harus sah
const call = (h: (typeof handlers)[number]) =>
  h.run(request(h.method, "http://x/api", { ...SALE, vendorPurchaseId: "v1", action: "approve_rx" }), { params: Promise.resolve({ id: "x" }) });

const SALE = {
  branchId: "b1", customerName: "Walk-in", channel: "pos_offline", deliveryMethod: "PICKUP", paymentMethod: "CASH",
  items: [{ productId: "p1", qty: 2 }],
};

describe("penjagaan akses semua rute", () => {
  it("menemukan rute", () => assert.ok(handlers.length > 60, String(handlers.length)));
  for (const h of handlers.filter((x) => !PUBLIC.has(x.name))) {
    it(`${h.name} ditolak tanpa login`, async () => {
      assert.equal((await call(h)).status, 401);
      assert.deepEqual(dbCalls, []);
    });
  }
  const internal = handlers.filter((h) => /^\w+ (admin|accounting|staff|owner|inventories|reports|branches\/)/.test(h.name));
  for (const h of internal) {
    it(`${h.name} tertutup untuk pelanggan`, async () => {
      await loginAs("customer");
      assert.ok([401, 403].includes((await call(h)).status));
      assert.ok(dbCalls.every((c) => c === "user.findUnique"));
    });
  }
  for (const h of handlers.filter((x) => /^\w+ (accounting\/reports|admin\/(reports|journals|periods)|owner)/.test(x.name))) {
    it(`${h.name} tertutup untuk kasir`, async () => {
      await loginAs("cashier_admin");
      assert.equal((await call(h)).status, 403);
    });
  }
});

describe("POST /api/transactions", () => {
  const branch = { id: "b1", code: "SMG", name: "S", shortName: "SMG", address: "Jl", siaNumber: "1", pharmacistName: "N", isCurrentlyOpen: true };
  let drug = "bebas";
  let deducted: string[] = [];
  let saved: Record<string, unknown> = {};

  beforeEach(async () => {
    drug = "bebas";
    deducted = ["p1"];
    saved = {};
    await loginAs("cashier_admin");
    db["branch.findUnique"] = () => branch;
    db["branchInventory.findMany"] = () => [
      { id: "i1", productId: "p1", stockQty: 5, sellPrice: 50000, buyPriceHpp: 30000, product: { name: "Obat", unit: "Strip", drugClassification: drug } },
    ];
    db["cashierShift.findFirst"] = () => ({ id: "s1" });
    db["accountingPeriod.findUnique"] = () => null;
    db["account.findMany"] = () => Object.values(COA).map((a) => ({ ...a, id: a.code }));
    db["member.findUnique"] = () => ({ id: "m1", name: "M", phone: "08", points: 50 });
    db["user.findFirst"] = () => null;
    db["transaction.create"] = ({ data }) => (saved = { id: "t1", ...data });
    db["transactionItem.createManyAndReturn"] = ({ data }) => data;
    db["journalEntry.create"] = ({ data }) => ({ id: "j1", ...data });
    db["journalLine.createManyAndReturn"] = ({ data }) => data;
    db["accountingJournal.createMany"] = () => ({ count: 1 });
    db["pointLedger.createMany"] = () => ({ count: 1 });
    db["member.updateMany"] = () => ({ count: 1 });
    db["$queryRaw"] = () => deducted.map((product_id) => ({ product_id }));
  });
  const sell = async (over: Record<string, unknown> = {}) => {
    const res = await postTransaction(request("POST", undefined, { ...SALE, ...over }));
    return { status: res.status, json: await res.json() };
  };
  const rejected = async (over: Record<string, unknown>, message: RegExp, status = 400) => {
    const r = await sell(over);
    assert.equal(r.status, status, JSON.stringify(r.json));
    assert.match(r.json.error, message);
    assert.ok(!dbCalls.includes("transaction.create"), "tidak boleh ada yang tersimpan");
  };

  it("menghitung total, kembalian, dan menyembunyikan HPP dari kasir", async () => {
    const { status, json } = await sell({ cashReceived: 120000, discount: 10000 });
    assert.equal(status, 201, JSON.stringify(json));
    assert.deepEqual([json.transaction.totalSales, json.transaction.changeAmount, json.transaction.status], [90000, 30000, "COMPLETED"]);
    assert.equal(saved.totalHpp, 60000);
    assert.ok(!/hpp|unitCost/i.test(JSON.stringify(json)));
  });
  it("menggabungkan obat yang sama dan mengecek stoknya", () =>
    rejected({ items: [{ productId: "p1", qty: 3 }, { productId: "p1", qty: 3 }] }, /tidak mencukupi/));
  it("menolak uang kurang", () => rejected({ cashReceived: 99999 }, /kurang/));
  it("membatasi diskon kasir", () => rejected({ discount: 10001 }, /dibatasi/, 403));
  it("menolak cabang lain", () => rejected({ branchId: "b2" }, /cabang/, 403));
  it("menolak data tidak valid", () => rejected({ items: [] }, /tidak valid/));
  it("menolak obat keras tanpa apoteker sah", async () => {
    drug = "keras";
    await rejected({}, /Obat Keras/);
    await rejected({ approvedByPharmacistId: "palsu" }, /Apoteker aktif/);
  });
  it("menolak tunai tanpa shift, tetapi mengizinkan QRIS", async () => {
    db["cashierShift.findFirst"] = () => null;
    await rejected({}, /shift/);
    assert.equal((await sell({ paymentMethod: "QRIS" })).status, 201);
  });
  it("menolak penukaran poin melebihi saldo", () => rejected({ memberId: "m1", redeemPoints: 51 }, /Poin member/));
  it("menukar dan menambah poin", async () => {
    let delta = 0;
    db["member.updateMany"] = ({ data }) => ((delta = data.points.increment), { count: 1 });
    const { json } = await sell({ memberId: "m1", redeemPoints: 20 });
    assert.deepEqual([json.transaction.totalSales, json.earnedPoints, delta], [98000, 9, -11]);
  });
  it("gagal bila stok atau poin keburu habis di tengah jalan", async () => {
    deducted = [];
    assert.equal((await sell()).status, 400);
    deducted = ["p1"];
    db["member.updateMany"] = () => ({ count: 0 });
    assert.equal((await sell({ memberId: "m1", redeemPoints: 20 })).status, 400);
  });
  it("Hold tidak memotong stok maupun menjurnal", async () => {
    const { json } = await sell({ hold: true });
    assert.equal(json.transaction.status, "PENDING");
    assert.ok(!dbCalls.some((c) => c === "$queryRaw" || c.startsWith("journal")));
  });
  it("pesanan web memakai promo server dan ongkir, bukan diskon dari browser", async () => {
    await loginAs("customer");
    const { status, json } = await sell({
      channel: "web_online", deliveryMethod: "GOSEND", shippingAddress: "Jl. A", paymentMethod: "QRIS", discount: 99999, promoCode: "SEHAT15",
    });
    assert.equal(status, 201, JSON.stringify(json));
    assert.equal(json.transaction.totalSales, 100000 - 15000 + 10000);
    assert.equal(saved.customerId, "user-customer");
  });
});

it("katalog publik tidak membocorkan harga beli", async () => {
  db["branch.findUnique"] = () => ({ id: "b1" });
  let select: Record<string, unknown> = {};
  db["branchInventory.findMany"] = (args) => ((select = args.select), []);
  assert.equal((await getProducts(request("GET", "http://x/api/products?branchId=b1"))).status, 200);
  assert.equal(select.buyPriceHpp, undefined);
});
