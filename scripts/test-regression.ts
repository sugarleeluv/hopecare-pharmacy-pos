/**
 * Tes regresi keamanan & kas. MENULIS ke database, jadi hanya mau jalan di Postgres lokal.
 *
 *   1. Arahkan DATABASE_URL & DIRECT_URL ke Postgres lokal, lalu `prisma db push` dan `tsx prisma/seed.ts`
 *   2. Jalankan server dengan env yang sama
 *   3. TEST_BASE_URL=http://localhost:3000 tsx scripts/test-regression.ts
 */
import { prisma } from "@/lib/prisma";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";
const dbHost = new URL(process.env.DATABASE_URL || "postgres://missing").hostname;
if (!["localhost", "127.0.0.1"].includes(dbHost)) {
  console.error(`Ditolak: DATABASE_URL mengarah ke "${dbHost}", bukan database lokal.`);
  process.exit(1);
}

let failed = 0;
function check(name: string, ok: boolean, detail: unknown = "") {
  if (!ok) failed += 1;
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${name}${ok ? "" : ` -> ${JSON.stringify(detail)}`}`);
}

async function api(path: string, cookie = "", method = "GET", body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { cookie, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const json = await res.json().catch(() => null);
  const setCookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, json, setCookie };
}

async function login(email: string, password: string) {
  const r = await api("/api/auth/login", "", "POST", { email, password });
  if (r.status !== 200) throw new Error(`Login ${email} gagal: ${r.status} ${JSON.stringify(r.json)}`);
  return r.setCookie;
}

async function main() {
  const customerEmail = "hendra.darmadi@gmail.com";
  const customer = await login(customerEmail, "Pasien#2026");
  const cashier = await login("ajeng.kasir@hopecare.id", "KasirSmg#2026");
  const pharmacist = await login("nadia.apoteker@hopecare.id", "AptSmg#2026");
  const owner = await login("eka.aprilia@hopecare.id", "Owner#2026");

  const cashierUser = await prisma.user.findUniqueOrThrow({ where: { email: "ajeng.kasir@hopecare.id" } });
  const customerUser = await prisma.user.findUniqueOrThrow({ where: { email: customerEmail } });
  const branchId = cashierUser.branchId!;
  const productId = async (sku: string) => (await prisma.product.findUniqueOrThrow({ where: { sku } })).id;
  const otc = await productId("PCT-500MG-01");
  const rxApproved = await productId("AMX-500MG-02");
  const rxForged = await productId("AML-5MG-14");
  await prisma.branchInventory.updateMany({ where: { branchId }, data: { stockQty: 500 } });
  const stock = async (id: string) =>
    (await prisma.branchInventory.findUniqueOrThrow({ where: { branchId_productId: { branchId, productId: id } } })).stockQty;
  const webOrder = (items: unknown[], extra = {}) =>
    api("/api/transactions", customer, "POST", {
      branchId, customerName: "Hendra", channel: "web_online", deliveryMethod: "PICKUP", paymentMethod: "QRIS", items, ...extra,
    });
  const posSale = (extra = {}) =>
    api("/api/transactions", cashier, "POST", {
      branchId, customerName: "Walk-in", channel: "pos_offline", deliveryMethod: "walk_in", paymentMethod: "CASH",
      items: [{ productId: otc, qty: 1 }], ...extra,
    });

  // --- Akses akun ---
  const takeover = await api("/api/auth/customer-email", "", "POST", { email: customerEmail });
  check("Tidak bisa login hanya bermodal email", !takeover.setCookie.includes("hopecare_session"), takeover.status);

  // --- Obat keras ---
  const cons = await api("/api/consultations", customer, "POST", { branchId, prescriptionNotes: "Amoxicillin", mode: "pharmacist_live" });
  const consId = cons.json?.consultation?.id;
  await api(`/api/consultations/${consId}/messages`, customer, "POST", {
    sender: "user", content: "halo", recommendedProductId: rxForged, isRxApproved: true,
  });
  const approve = await api(`/api/consultations/${consId}`, pharmacist, "PATCH", { action: "approve_rx", productId: rxApproved });
  check("Apoteker tetap bisa menyetujui resep", approve.status === 200, approve.json);
  const forged = await webOrder([{ productId: rxForged, qty: 1 }], { consultationId: consId });
  check("Persetujuan resep palsu dari pelanggan ditolak", forged.status === 400, forged.status);
  const legit = await webOrder([{ productId: rxApproved, qty: 1 }], { consultationId: consId });
  check("Obat keras yang disetujui apoteker tetap bisa dibeli", legit.status === 201, legit.json);

  // --- Lampiran & dokumen resep ---
  const evil = await api(`/api/consultations/${consId}/messages`, customer, "POST", {
    sender: "user", content: "x", attachmentUrl: "https://evil.example/login",
  });
  check("Lampiran ke situs luar ditolak", evil.status === 400, evil.status);
  const ownUrl = `/api/uploads/file?path=${encodeURIComponent(`rx/${customerUser.id}/a.jpg`)}`;
  const own = await api(`/api/consultations/${consId}/messages`, customer, "POST", { sender: "user", content: "x", attachmentUrl: ownUrl });
  check("Lampiran milik sendiri diterima", own.status === 201, own.json);
  check("Kasir tidak bisa membuka dokumen resep", (await api(ownUrl, cashier)).status === 403);
  check("Apoteker boleh membuka dokumen resep", (await api(ownUrl, pharmacist)).status === 404, "404 = lolos izin, file memang tidak ada");

  // --- Poin member ---
  const member = await prisma.member.create({ data: { phone: `08${Date.now()}`, name: "Member Lain", points: 500 } });
  const steal = await webOrder([{ productId: otc, qty: 5 }], { memberId: member.id, redeemPoints: 100 });
  check("Pelanggan web tidak bisa memakai poin member lain", steal.status === 400, steal.status);

  // --- Nomor invoice ---
  const plain = await webOrder([{ productId: otc, qty: 2 }]);
  check("Pesanan web biasa berhasil", plain.status === 201, plain.json);
  check("Nomor invoice sulit ditebak", /\/[0-9A-Z]{8,}$/.test(plain.json?.transaction?.invoiceNumber ?? ""), plain.json?.transaction?.invoiceNumber);

  // --- Alur status ---
  const held = await posSale({ hold: true });
  const heldDone = await api(`/api/transactions/${held.json?.transaction?.id}`, cashier, "PATCH", { status: "completed" });
  check("Transaksi Hold tidak bisa langsung diselesaikan", heldDone.status === 400, heldDone.status);
  const orderId = plain.json?.transaction?.id;
  for (const status of ["preparing", "ready", "completed"]) {
    const r = await api(`/api/transactions/${orderId}`, cashier, "PATCH", { status });
    check(`Pesanan web maju ke ${status}`, r.status === 200, r.json);
  }
  const back = await api(`/api/transactions/${orderId}`, cashier, "PATCH", { status: "preparing" });
  check("Pesanan selesai tidak bisa dimundurkan kasir", back.status === 400, back.status);

  const toCancel = await webOrder([{ productId: otc, qty: 3 }]);
  const before = await stock(otc);
  const cancels = await Promise.all(
    Array.from({ length: 6 }, () => api(`/api/transactions/${toCancel.json.transaction.id}`, owner, "PATCH", { status: "cancelled" }))
  );
  check("Pembatalan bersamaan mengembalikan stok sekali saja", (await stock(otc)) === before + 3,
    { selisih: (await stock(otc)) - before, status: cancels.map((c) => c.status) });

  // --- Kas shift ---
  await prisma.cashierShift.updateMany({ where: { branchId, status: "OPEN" }, data: { status: "CLOSED", closedAt: new Date() } });
  await api("/api/admin/shifts", cashier, "POST", { branchId, openingCash: 1_000_000 });
  const sale = await posSale();
  const saleTotal = sale.json.transaction.totalSales as number;
  const cancelled = await posSale();
  await api(`/api/transactions/${cancelled.json.transaction.id}`, owner, "PATCH", { status: "cancelled" });
  const restock = await api("/api/inventories/restock", cashier, "POST", {
    branchId, productId: otc, qty: 10, buyPriceHpp: 5000, supplierName: "PBF Tes", paymentMethod: "kas",
  });
  check("Restock tunai berhasil", restock.status === 201, restock.json);
  const shift = (await api(`/api/admin/shifts?branchId=${branchId}`, cashier)).json;
  check("Kas seharusnya memperhitungkan restock & pembatalan tunai",
    shift.activeShift.expectedCash === 1_000_000 + saleTotal - 50_000,
    { dapat: shift.activeShift.expectedCash, harus: 1_000_000 + saleTotal - 50_000 });
  const closes = await Promise.all(
    Array.from({ length: 5 }, () => api(`/api/admin/shifts/${shift.activeShift.id}/close`, cashier, "POST", { actualCash: 1_000_000 }))
  );
  check("Shift hanya bisa ditutup sekali", closes.filter((c) => c.status === 200).length === 1, closes.map((c) => c.status));

  // --- Penjualan POS ---
  await api("/api/admin/shifts", cashier, "POST", { branchId, openingCash: 0 });
  const otcList = await prisma.product.findMany({
    where: { drugClassification: { not: "keras" } }, orderBy: { sku: "asc" }, take: 4,
  });
  const cart = otcList.map((p, i) => ({ productId: p.id, qty: i + 1 }));
  const newMember = (points: number) =>
    prisma.member.create({ data: { phone: `09${Date.now()}`, name: "Member POS", points } });
  const buyer = await newMember(100);
  const stockBefore = await Promise.all(cart.map((i) => stock(i.productId)));
  const multi = await posSale({ items: cart, memberId: buyer.id, redeemPoints: 10, discount: 1000 });
  const multiTx = multi.json?.transaction;
  check("Penjualan POS beberapa obat berhasil", multi.status === 201 && multiTx?.items.length === cart.length, multi.json);
  const stockAfter = await Promise.all(cart.map((i) => stock(i.productId)));
  check("Stok tiap obat terpotong sesuai jumlah", cart.every((i, n) => stockBefore[n] - stockAfter[n] === i.qty), { stockBefore, stockAfter });
  const cards = await prisma.stockMovement.findMany({ where: { referenceId: multiTx.invoiceNumber } });
  check("Kartu stok mencatat saldo akhir yang benar",
    cards.length === cart.length &&
      cart.every((i, n) => cards.some((c) => c.productId === i.productId && c.type === "SALE" && c.qtyOut === i.qty && c.balanceAfter === stockAfter[n] && Math.abs(Date.now() - c.createdAt.getTime()) < 60_000)),
    cards);
  const entry = await prisma.journalEntry.findUniqueOrThrow({
    where: { entryNumber: multiTx.invoiceNumber }, include: { lines: { include: { account: true } } },
  });
  const legacy = await prisma.accountingJournal.findMany({ where: { transactionId: multiTx.id } });
  const balanced = (rows: Array<{ debit: number; credit: number }>) =>
    rows.length > 0 && rows.reduce((sum, r) => sum + r.debit - r.credit, 0) === 0;
  check("Jurnal penjualan seimbang dan kasnya sesuai total",
    balanced(entry.lines) && balanced(legacy) &&
      entry.lines.find((l) => l.account.code === "1-101")?.debit === multiTx.totalSales,
    entry.lines);
  check("Poin member ditukar dan ditambah dengan benar",
    (await prisma.member.findUniqueOrThrow({ where: { id: buyer.id } })).points === 100 - 10 + multi.json.earnedPoints, multi.json.earnedPoints);
  check("Kasir tidak menerima data HPP",
    multiTx.totalHpp === undefined && multiTx.items.every((i: Record<string, unknown>) => i.unitBuyHpp === undefined && i.unitCost === undefined && i.lineTotalHpp === undefined));

  const mixed = await Promise.all(
    Array.from({ length: 6 }, (_, n) => posSale({ items: n % 2 ? [...cart].reverse() : cart }))
  );
  check("Kasir bersamaan dengan urutan obat berbeda tidak saling mengunci", mixed.every((r) => r.status === 201), mixed.map((r) => r.status));
  const saver = await newMember(10);
  const redeems = await Promise.all(Array.from({ length: 4 }, () => posSale({ memberId: saver.id, redeemPoints: 10 })));
  check("Poin member tidak bisa ditukar dobel", redeems.filter((r) => r.status === 201).length === 1, redeems.map((r) => r.status));
  await prisma.branchInventory.updateMany({ where: { branchId, productId: cart[0].productId }, data: { stockQty: 1 } });
  const lastUnit = await Promise.all(
    Array.from({ length: 5 }, () => posSale({ items: [{ productId: cart[0].productId, qty: 1 }] }))
  );
  check("Stok terakhir hanya terjual sekali",
    lastUnit.filter((r) => r.status === 201).length === 1 && lastUnit.every((r) => r.status === 201 || r.status === 400) && (await stock(cart[0].productId)) === 0,
    lastUnit.map((r) => r.status));

  const parked = await posSale({ hold: true });
  const resumed = await posSale({ resumeTransactionId: parked.json.transaction.id });
  check("Transaksi Hold yang dilanjutkan menggantikan versi yang ditahan",
    resumed.status === 201 && (await prisma.transaction.count({ where: { id: parked.json.transaction.id } })) === 0, resumed.json);
  const rxCart = { items: [{ productId: rxApproved, qty: 1 }] };
  check("Obat keras di POS ditolak tanpa apoteker", (await posSale(rxCart)).status === 400);
  const nadia = await prisma.user.findUniqueOrThrow({ where: { email: "nadia.apoteker@hopecare.id" } });
  const rxSale = await posSale({ ...rxCart, approvedByPharmacistId: nadia.id });
  check("Obat keras di POS lolos dengan apoteker cabang", rxSale.json?.transaction?.approvedByPharmacistId === nadia.id, rxSale.json);

  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const period = { year: wib.getUTCFullYear(), month: wib.getUTCMonth() + 1, branchId };
  await prisma.accountingPeriod.upsert({
    where: { year_month_branchId: period }, update: { status: "CLOSED" }, create: { ...period, status: "CLOSED" },
  });
  const beforeClosed = await stock(cart[1].productId);
  const closedSale = await posSale({ items: [cart[1]] });
  await prisma.accountingPeriod.update({ where: { year_month_branchId: period }, data: { status: "OPEN" } });
  check("Periode tertutup menolak penjualan tanpa memotong stok",
    closedSale.status === 400 && (await stock(cart[1].productId)) === beforeClosed, closedSale.json);

  // --- Utang & refund vendor bersamaan ---
  const debt = await api("/api/inventories/restock", owner, "POST", {
    branchId, productId: otc, qty: 10, buyPriceHpp: 5000, supplierName: "PBF Tes", paymentMethod: "utang",
  });
  const debtId = debt.json.vendorPurchase.id as string;
  await Promise.all(
    Array.from({ length: 5 }, () => api(`/api/accounting/payables/${debtId}/pay`, owner, "POST", { amount: 50_000, paymentSource: "bank" }))
  );
  const paid = await prisma.vendorPayablePayment.aggregate({ where: { vendorPurchaseId: debtId }, _sum: { amount: true } });
  check("Utang PBF tidak bisa terbayar dobel", paid._sum.amount === 50_000, paid._sum.amount);

  const refund = await api("/api/admin/vendor-refunds", cashier, "POST", {
    vendorPurchaseId: restock.json.vendorPurchase.id, qty: 4, refundReason: "Kemasan rusak",
  });
  const beforeRefund = await stock(otc);
  await Promise.all(
    Array.from({ length: 5 }, () => api(`/api/admin/vendor-refunds/${refund.json.refund.id}/review`, owner, "POST", { action: "APPROVE" }))
  );
  check("Refund vendor hanya diproses sekali", (await stock(otc)) === beforeRefund - 4, beforeRefund - (await stock(otc)));

  // --- Sesi: dijalankan terakhir karena mengubah token_version ---
  await prisma.user.update({ where: { id: customerUser.id }, data: { tokenVersion: { increment: 1 } } });
  check("Sesi yang dicabut tidak bisa membaca konsultasi", (await api("/api/consultations", customer)).status === 401);
  check("Sesi yang dicabut tidak bisa mengubah profil",
    (await api("/api/profile", customer, "PATCH", { name: "Penyusup" })).status === 401);
  const fresh = await login(customerEmail, "Pasien#2026");
  const patched = await api("/api/profile", fresh, "PATCH", { name: customerUser.name });
  const me = await api("/api/auth/me?portal=customer", patched.setCookie);
  check("Tetap login setelah menyimpan profil", me.json?.user?.id === customerUser.id, me.json);

  const attempts: number[] = [];
  for (let i = 0; i < 15; i += 1) {
    attempts.push((await api("/api/auth/login", "", "POST", { email: "tebak@hopecare.id", password: `salah${i}` })).status);
  }
  check("Tebak password beruntun dibatasi", attempts.includes(429), attempts);

  console.log(failed ? `\n${failed} tes gagal` : "\nSemua tes lolos");
}

main()
  .catch((e) => {
    failed += 1;
    console.error("[ERROR]", e);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(failed ? 1 : 0);
  });
