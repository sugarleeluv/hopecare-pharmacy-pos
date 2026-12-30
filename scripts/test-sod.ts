import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import {
  signSessionToken,
  verifySessionToken,
  isStaffRole,
} from "@/lib/session-token";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];
const cleanupIds: {
  draftJournalIds: string[];
  tempUserIds: string[];
} = {
  draftJournalIds: [],
  tempUserIds: [],
};

function record(name: string, passed: boolean, detail: string) {
  results.push({ name, passed, detail });
  const tag = passed ? "[PASS]" : "[FAIL]";
  console.log(`${tag} ${name} -> ${detail}`);
}

function assert(name: string, condition: boolean, detail: string) {
  record(name, condition, detail);
}

function extractCookieHeader(res: Response): string {
  const getSetCookie = (
    res.headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;

  const rawCookies = getSetCookie
    ? getSetCookie.call(res.headers)
    : res.headers.get("set-cookie")
      ? [res.headers.get("set-cookie")!]
      : [];

  return rawCookies
    .map((c) => c.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function apiFetch(
  path: string,
  options: {
    method?: string;
    cookie?: string;
    body?: unknown;
  } = {}
) {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.cookie = options.cookie;
  if (options.body !== undefined) headers["content-type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }

  return { res, status: res.status, json, cookie: extractCookieHeader(res) };
}

async function loginAs(
  email: string,
  password: string,
  portal: "staff" | "customer"
) {
  return apiFetch("/api/auth/login", {
    method: "POST",
    body: { email, password, portal },
  });
}

async function runUnitChecks() {
  console.log("\n=== 1. UNIT CHECK: SEEDED ACCOUNTS, SCRYPT & HMAC TOKEN ===");

  const expectedCredentials = [
    { email: "eka.aprilia@hopecare.id", pass: "Owner#2026", role: "super_admin", staff: true },
    { email: "jeje.akuntansi@hopecare.id", pass: "Akun#2026", role: "accounting_staff", staff: true },
    { email: "nadia.apoteker@hopecare.id", pass: "AptSmg#2026", role: "pharmacist", staff: true },
    { email: "ajeng.kasir@hopecare.id", pass: "KasirSmg#2026", role: "cashier_admin", staff: true },
    { email: "dimas.apoteker@hopecare.id", pass: "AptBym#2026", role: "pharmacist", staff: true },
    { email: "ela.kasir@hopecare.id", pass: "KasirBym#2026", role: "cashier_admin", staff: true },
    { email: "ratna.apoteker@hopecare.id", pass: "AptYk#2026", role: "pharmacist", staff: true },
    { email: "kasir.yk@hopecare.id", pass: "KasirYk#2026", role: "cashier_admin", staff: true },
    { email: "hendra.darmadi@gmail.com", pass: "Pasien#2026", role: "customer", staff: false },
  ];

  let allCredsOk = true;
  for (const cred of expectedCredentials) {
    const user = await prisma.user.findUnique({ where: { email: cred.email } });
    const ok =
      Boolean(user) &&
      user?.role === cred.role &&
      (await verifyPassword(cred.pass, user?.passwordHash)) &&
      !(await verifyPassword("WrongPass!", user?.passwordHash)) &&
      isStaffRole(user?.role) === cred.staff;

    if (!ok) {
      allCredsOk = false;
      record(`Seeded account ${cred.email}`, false, "Mismatch role/password/hash");
    }
  }
  assert(
    "All 9 seeded accounts verified (scrypt + role)",
    allCredsOk,
    `${expectedCredentials.length} akun cocok`
  );

  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: "eka.aprilia@hopecare.id" },
  });
  const token = await signSessionToken({
    userId: owner.id,
    name: owner.name,
    email: owner.email,
    role: "super_admin",
    branchId: null,
  });
  const verified = await verifySessionToken(token);
  const tampered = await verifySessionToken(token.slice(0, -3) + "xxx");
  assert(
    "HMAC-SHA256 session sign & tamper rejection",
    Boolean(verified && verified.email === owner.email && tampered === null),
    "Valid token accepted, tampered token rejected"
  );
}

async function runHttpSodChecks() {
  console.log(`\n=== 2. LIVE HTTP SoD CHECKS (${BASE_URL}) ===`);

  // Cek apakah dev server nyala
  try {
    await fetch(`${BASE_URL}/api/branches`);
  } catch {
    throw new Error(
      `Server tidak bisa dihubungi di ${BASE_URL}. Jalankan "pnpm dev" di terminal lain dulu ya!`
    );
  }

  const [smg, bym, kerasProd, freeProd, sampleConsult, sampleCompletedTx, sampleInvoiceTx] =
    await Promise.all([
      prisma.branch.findUniqueOrThrow({ where: { code: "SMG" } }),
      prisma.branch.findUniqueOrThrow({ where: { code: "BYM" } }),
      prisma.product.findFirstOrThrow({ where: { drugClassification: "keras" } }),
      prisma.product.findFirstOrThrow({ where: { drugClassification: "bebas" } }),
      prisma.consultation.findFirst({ where: { branch: { code: "SMG" } } }),
      prisma.transaction.findFirst({
        where: {
          branch: { code: "SMG" },
          status: { in: ["completed", "COMPLETED"] },
        },
      }),
      prisma.transaction.findFirst({
        where: { branch: { code: "SMG" } },
      }),
    ]);

  // --- A. Portal Segregation ---
  const custToStaff = await loginAs("hendra.darmadi@gmail.com", "Pasien#2026", "staff");
  assert(
    "Portal SoD: Customer ditolak masuk portal staff",
    custToStaff.status === 403,
    `HTTP ${custToStaff.status}`
  );

  const staffToCust = await loginAs("ajeng.kasir@hopecare.id", "KasirSmg#2026", "customer");
  assert(
    "Portal SoD: Staff ditolak masuk portal customer",
    staffToCust.status === 403,
    `HTTP ${staffToCust.status}`
  );

  // Login semua role valid
  const [ownerLogin, accLogin, pharmSmgLogin, cashierSmgLogin, custLogin] =
    await Promise.all([
      loginAs("eka.aprilia@hopecare.id", "Owner#2026", "staff"),
      loginAs("jeje.akuntansi@hopecare.id", "Akun#2026", "staff"),
      loginAs("nadia.apoteker@hopecare.id", "AptSmg#2026", "staff"),
      loginAs("ajeng.kasir@hopecare.id", "KasirSmg#2026", "staff"),
      loginAs("hendra.darmadi@gmail.com", "Pasien#2026", "customer"),
    ]);

  assert(
    "Login 5 role berhasil & dapat cookie",
    [ownerLogin, accLogin, pharmSmgLogin, cashierSmgLogin, custLogin].every(
      (r) => r.status === 200 && Boolean(r.cookie)
    ),
    "Owner, Akuntansi, Apoteker SMG, Kasir SMG, Customer OK"
  );

  const ownerCookie = ownerLogin.cookie;
  const accCookie = accLogin.cookie;
  const pharmCookie = pharmSmgLogin.cookie;
  const cashierCookie = cashierSmgLogin.cookie;
  const custCookie = custLogin.cookie;

  // --- B. Isolasi Cabang ---
  const cashierOpenBymShift = await apiFetch("/api/admin/shifts", {
    method: "POST",
    cookie: cashierCookie,
    body: { branchId: bym.id, openingCash: 100000 },
  });
  assert(
    "Branch SoD: Kasir SMG ditolak buka shift cabang BYM",
    cashierOpenBymShift.status === 403,
    `HTTP ${cashierOpenBymShift.status}`
  );

  const cashierPatchBym = await apiFetch(`/api/branches/${bym.id}`, {
    method: "PATCH",
    cookie: cashierCookie,
    body: { toggleOpen: true },
  });
  assert(
    "Branch SoD: Kasir SMG ditolak ubah status cabang BYM",
    cashierPatchBym.status === 403,
    `HTTP ${cashierPatchBym.status}`
  );

  const pharmSearchBym = await apiFetch(
    `/api/staff/products/search?branchId=${bym.id}`,
    { cookie: pharmCookie }
  );
  assert(
    "Branch SoD: Apoteker SMG ditolak akses produk cabang BYM",
    pharmSearchBym.status === 403,
    `HTTP ${pharmSearchBym.status}`
  );

  // --- C. Kewenangan Klinis Eksklusif Apoteker ---
  if (sampleConsult) {
    const ownerSendAsPharm = await apiFetch(
      `/api/consultations/${sampleConsult.id}/messages`,
      {
        method: "POST",
        cookie: ownerCookie,
        body: { sender: "pharmacist", content: "Tes kirim atas nama apoteker" },
      }
    );
    assert(
      "Clinical SoD: Owner ditolak kirim pesan sebagai Apoteker",
      ownerSendAsPharm.status === 403,
      `HTTP ${ownerSendAsPharm.status}`
    );

    const ownerRejectRx = await apiFetch(`/api/consultations/${sampleConsult.id}`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { action: "reject_rx", pharmacistNote: "Tes reject oleh owner" },
    });
    assert(
      "Clinical SoD: Owner ditolak approve/reject resep (khusus Apoteker)",
      ownerRejectRx.status === 403,
      `HTTP ${ownerRejectRx.status}`
    );
  }

  const cashierConsult = await apiFetch("/api/consultations", {
    cookie: cashierCookie,
  });
  assert(
    "Clinical SoD: Kasir ditolak baca konsultasi klinis",
    cashierConsult.status === 403,
    `HTTP ${cashierConsult.status}`
  );

  // --- D. Kontrol POS, Diskon, Obat Keras, & Pembatalan ---
  const pharmPos = await apiFetch("/api/transactions", {
    method: "POST",
    cookie: pharmCookie,
    body: {
      branchId: smg.id,
      channel: "pos_offline",
      deliveryMethod: "PICKUP",
      paymentMethod: "QRIS",
      items: [{ productId: freeProd.id, qty: 1 }],
    },
  });
  assert(
    "POS SoD: Apoteker ditolak transaksi POS",
    pharmPos.status === 403,
    `HTTP ${pharmPos.status}`
  );

  const cashierHugeDiscount = await apiFetch("/api/transactions", {
    method: "POST",
    cookie: cashierCookie,
    body: {
      branchId: smg.id,
      channel: "pos_offline",
      deliveryMethod: "PICKUP",
      paymentMethod: "QRIS",
      discount: 999999,
      items: [{ productId: freeProd.id, qty: 1 }],
    },
  });
  assert(
    "POS SoD: Kasir ditolak beri diskon di atas plafon",
    cashierHugeDiscount.status === 400 || cashierHugeDiscount.status === 403,
    `HTTP ${cashierHugeDiscount.status}`
  );

  const cashierSellKerasNoPharm = await apiFetch("/api/transactions", {
    method: "POST",
    cookie: cashierCookie,
    body: {
      branchId: smg.id,
      channel: "pos_offline",
      deliveryMethod: "PICKUP",
      paymentMethod: "QRIS",
      items: [{ productId: kerasProd.id, qty: 1 }],
    },
  });
  assert(
    "POS SoD: Kasir ditolak jual Obat Keras (Rx) tanpa verifikasi Apoteker",
    cashierSellKerasNoPharm.status === 400 || cashierSellKerasNoPharm.status === 403,
    `HTTP ${cashierSellKerasNoPharm.status}`
  );

  if (sampleCompletedTx) {
    const cashierCancelCompleted = await apiFetch(
      `/api/transactions/${sampleCompletedTx.id}`,
      {
        method: "PATCH",
        cookie: cashierCookie,
        body: { status: "cancelled" },
      }
    );
    assert(
      "POS SoD: Kasir ditolak cancel transaksi yang sudah COMPLETED",
      cashierCancelCompleted.status === 403,
      `HTTP ${cashierCancelCompleted.status}`
    );
  }

  const cashierReturns = await apiFetch("/api/admin/returns", {
    method: "POST",
    cookie: cashierCookie,
    body: {},
  });
  assert(
    "POS SoD: Retur penjualan pelanggan tetap diblokir (403)",
    cashierReturns.status === 403,
    `HTTP ${cashierReturns.status}`
  );

  const cashierTxList = await apiFetch(`/api/transactions?branchId=${smg.id}`, {
    cookie: cashierCookie,
  });
  const firstCashierTx = (
    cashierTxList.json?.transactions as Array<Record<string, unknown>> | undefined
  )?.[0];
  assert(
    "Least Privilege: Kasir tidak menerima field HPP di daftar transaksi",
    cashierTxList.status === 200 &&
      (!firstCashierTx || firstCashierTx.totalHpp === undefined),
    `HTTP ${cashierTxList.status}, totalHpp=${String(firstCashierTx?.totalHpp)}`
  );

  if (sampleInvoiceTx) {
    const publicInv = await apiFetch(
      `/api/transactions?invoiceNumber=${encodeURIComponent(sampleInvoiceTx.invoiceNumber)}`
    );
    const pubTx = (
      publicInv.json?.transactions as Array<Record<string, unknown>> | undefined
    )?.[0];
    assert(
      "Privasi Publik: Lookup invoice tanpa login tidak membocorkan clinicalNotes",
      publicInv.status === 200 && (!pubTx || pubTx.clinicalNotes === undefined),
      `HTTP ${publicInv.status}, clinicalNotes=${String(pubTx?.clinicalNotes)}`
    );
  }

  // --- E. Inventori, HPP, & Restock ---
  const [pharmInv, cashierInv, accInv] = await Promise.all([
    apiFetch(`/api/inventories?branchId=${smg.id}`, { cookie: pharmCookie }),
    apiFetch(`/api/inventories?branchId=${smg.id}`, { cookie: cashierCookie }),
    apiFetch(`/api/inventories?branchId=${smg.id}`, { cookie: accCookie }),
  ]);

  const pharmFirstInv = (
    pharmInv.json?.inventories as Array<Record<string, unknown>> | undefined
  )?.[0];
  const cashierFirstInv = (
    cashierInv.json?.inventories as Array<Record<string, unknown>> | undefined
  )?.[0];
  const accFirstInv = (
    accInv.json?.inventories as Array<Record<string, unknown>> | undefined
  )?.[0];

  assert(
    "Least Privilege: Apoteker tidak bisa melihat buyPriceHpp",
    pharmInv.status === 200 && (pharmFirstInv?.buyPriceHpp == null),
    `HTTP ${pharmInv.status}, buyPriceHpp=${String(pharmFirstInv?.buyPriceHpp)}`
  );
  assert(
    "Least Privilege: Kasir tidak bisa melihat buyPriceHpp",
    cashierInv.status === 200 && (cashierFirstInv?.buyPriceHpp == null),
    `HTTP ${cashierInv.status}, buyPriceHpp=${String(cashierFirstInv?.buyPriceHpp)}`
  );
  assert(
    "Akses Akuntansi: Staf Akuntansi bisa melihat valuasi & HPP inventori",
    accInv.status === 200 && typeof accFirstInv?.buyPriceHpp === "number",
    `HTTP ${accInv.status}, buyPriceHpp=${String(accFirstInv?.buyPriceHpp)}`
  );

  const cashierRestockBank = await apiFetch("/api/inventories/restock", {
    method: "POST",
    cookie: cashierCookie,
    body: {
      branchId: smg.id,
      productId: freeProd.id,
      qty: 1,
      buyPriceHpp: 5000,
      paymentMethod: "bank",
    },
  });
  assert(
    "Procurement SoD: Kasir ditolak restock dengan pembayaran Bank",
    cashierRestockBank.status === 403,
    `HTTP ${cashierRestockBank.status}`
  );

  const cashierRestockPrice = await apiFetch("/api/inventories/restock", {
    method: "POST",
    cookie: cashierCookie,
    body: {
      branchId: smg.id,
      productId: freeProd.id,
      qty: 1,
      buyPriceHpp: 5000,
      sellPrice: 99999,
      paymentMethod: "utang",
    },
  });
  assert(
    "Procurement SoD: Kasir ditolak ubah sellPrice saat restock",
    cashierRestockPrice.status === 403,
    `HTTP ${cashierRestockPrice.status}`
  );

  // --- F. Akuntansi: Maker-Checker, COA, Tutup Buku, & Laporan ---
  const cashierTxHistory = await apiFetch("/api/reports/transaction-history", {
    cookie: cashierCookie,
  });
  assert(
    "Report SoD: Kasir ditolak akses histori transaksi keuangan",
    cashierTxHistory.status === 403,
    `HTTP ${cashierTxHistory.status}`
  );

  const accCreateCoa = await apiFetch("/api/accounting/accounts", {
    method: "POST",
    cookie: accCookie,
    body: {
      code: "5-999",
      name: "Beban Uji SoD",
      category: "BEBAN",
      normalBalance: "DEBIT",
    },
  });
  assert(
    "COA SoD: Staf Akuntansi ditolak tambah akun COA (khusus Owner)",
    accCreateCoa.status === 403,
    `HTTP ${accCreateCoa.status}`
  );

  const accClosePeriod = await apiFetch("/api/admin/periods", {
    method: "POST",
    cookie: accCookie,
    body: { branchId: smg.id, year: 2025, month: 1 },
  });
  assert(
    "Period SoD: Staf Akuntansi ditolak tutup periode (khusus Owner)",
    accClosePeriod.status === 403,
    `HTTP ${accClosePeriod.status}`
  );

  const accManualPayable = await apiFetch("/api/accounting/payables", {
    method: "POST",
    cookie: accCookie,
    body: {
      invoiceNumber: "TEST-SOD-INV-001",
      partnerId: "dummy",
      branchId: smg.id,
      invoiceDate: "2026-12-30",
      dueDate: "2027-01-29",
      totalAmount: 100000,
    },
  });
  assert(
    "Payable SoD: Staf Akuntansi ditolak input tagihan PBF manual tanpa barang",
    accManualPayable.status === 403,
    `HTTP ${accManualPayable.status}`
  );

  // Maker-Checker Jurnal Manual
  const accCreateJournal = await apiFetch("/api/admin/journals", {
    method: "POST",
    cookie: accCookie,
    body: {
      branchId: smg.id,
      description: "Uji Maker-Checker SoD (akan dihapus otomatis)",
      status: "POSTED", // coba langsung POSTED, harus dipaksa DRAFT
      lines: [
        { accountCode: "5-201", debit: 10000, credit: 0, memo: "Test debit" },
        { accountCode: "1-101", debit: 0, credit: 10000, memo: "Test credit" },
      ],
    },
  });

  const createdEntry = accCreateJournal.json?.entry as
    | { id: string; status: string }
    | undefined;

  if (createdEntry?.id) {
    cleanupIds.draftJournalIds.push(createdEntry.id);
  }

  assert(
    "Maker-Checker: Jurnal manual Staf Akuntansi wajib tersimpan sebagai DRAFT",
    accCreateJournal.status === 201 && createdEntry?.status === "DRAFT",
    `HTTP ${accCreateJournal.status}, status=${String(createdEntry?.status)}`
  );

  if (createdEntry?.id) {
    const accSelfPost = await apiFetch(`/api/admin/journals/${createdEntry.id}`, {
      method: "PATCH",
      cookie: accCookie,
      body: { action: "post" },
    });
    assert(
      "Maker-Checker: Staf Akuntansi ditolak mem-posting draft buatannya sendiri",
      accSelfPost.status === 403,
      `HTTP ${accSelfPost.status}`
    );

    const accSelfValidate = await apiFetch("/api/admin/journals/validate", {
      method: "POST",
      cookie: accCookie,
      body: { mode: "single", entryId: createdEntry.id },
    });
    assert(
      "Maker-Checker: Bulk/single validate menolak self-approval maker",
      accSelfValidate.status === 403 ||
        accSelfValidate.json?.validatedCount === 0,
      `HTTP ${accSelfValidate.status}, validatedCount=${String(accSelfValidate.json?.validatedCount)}`
    );
  }

  const accReceivables = await apiFetch("/api/admin/receivables", {
    cookie: accCookie,
  });
  assert(
    "Receivable Access: Staf Akuntansi diizinkan audit daftar piutang",
    accReceivables.status === 200,
    `HTTP ${accReceivables.status}`
  );

  // --- G. Security Logs Anti-Spoofing & Token Revocation ---
  const custSpoofLog = await apiFetch("/api/security-logs", {
    method: "POST",
    cookie: custCookie,
    body: {
      module: "Keuangan",
      action: "Percobaan spoofing log dari customer",
      severity: "critical",
    },
  });
  assert(
    "Audit Log SoD: Client/Customer ditolak menyuntik log modul Keuangan",
    custSpoofLog.status === 403,
    `HTTP ${custSpoofLog.status}`
  );

  const accReadLogs = await apiFetch("/api/security-logs", { cookie: accCookie });
  assert(
    "Audit Log SoD: Non-Owner ditolak membaca Log Keamanan",
    accReadLogs.status === 403,
    `HTTP ${accReadLogs.status}`
  );

  // Test Token Revocation saat offboarding / reset password
  const tempEmail = `sod.temp.${Date.now()}@hopecare.id`;
  const tempPass = "TempSod#2026";
  const createTempStaff = await apiFetch("/api/staff/users", {
    method: "POST",
    cookie: ownerCookie,
    body: {
      name: "Temp SoD Tester",
      email: tempEmail,
      password: tempPass,
      role: "cashier_admin",
      branchId: smg.id,
    },
  });

  const tempUserId = (
    createTempStaff.json?.user as { id?: string } | undefined
  )?.id;

  if (tempUserId) {
    cleanupIds.tempUserIds.push(tempUserId);

    const tempLogin = await loginAs(tempEmail, tempPass, "staff");
    const beforeRevoke = await apiFetch(`/api/inventories?branchId=${smg.id}`, {
      cookie: tempLogin.cookie,
    });

    const deactivateRes = await apiFetch("/api/staff/users", {
      method: "PATCH",
      cookie: ownerCookie,
      body: { userId: tempUserId, isActive: false },
    });

    const afterRevoke = await apiFetch(`/api/inventories?branchId=${smg.id}`, {
      cookie: tempLogin.cookie,
    });

    assert(
      "Session Revocation: Cookie staf langsung mati (401) setelah dinonaktifkan Owner",
      beforeRevoke.status === 200 &&
        deactivateRes.status === 200 &&
        afterRevoke.status === 401,
      `before=${beforeRevoke.status}, patch=${deactivateRes.status}, after=${afterRevoke.status}`
    );
  } else {
    record(
      "Session Revocation: Buat akun dummy untuk uji revokasi",
      false,
      `Gagal create temp staff (HTTP ${createTempStaff.status})`
    );
  }
}

async function cleanup() {
  if (cleanupIds.draftJournalIds.length > 0) {
    await prisma.journalEntry.deleteMany({
      where: { id: { in: cleanupIds.draftJournalIds }, status: "DRAFT" },
    });
  }
  if (cleanupIds.tempUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: cleanupIds.tempUserIds } },
    });
  }
}

async function run() {
  try {
    await runUnitChecks();
    await runHttpSodChecks();
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);

  console.log("\n==========================================");
  console.log(`RINGKASAN AUDIT SoD: ${passed}/${results.length} PASS`);
  console.log("==========================================");

  if (failed.length > 0) {
    console.log("\nSkenario yang masih FAIL:");
    for (const f of failed) {
      console.log(` - ${f.name} (${f.detail})`);
    }
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("\n[FATAL]", err instanceof Error ? err.message : err);
  process.exit(1);
});
