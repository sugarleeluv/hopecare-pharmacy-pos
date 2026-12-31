import { resetFakes } from "./setup";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { formatWhatsappWaMe, OFFICIAL_BRANCHES } from "@/lib/branches-config";
import { isReportRoute, sanitizeCallbackUrl, sanitizeLoginCallbackUrl } from "@/lib/callback-url";
import { getProductDisplayMeta, getStockDisplayMeta, matchesSymptomFilter } from "@/lib/catalog";
import { formatDateTimeWIB, formatFullDateTimeWIB, formatIDR, formatTimeWIB, generateInvoiceNumber, generateJournalRef, parseJsonArray } from "@/lib/format";
import * as oauth from "@/lib/google-oauth";
import * as owner from "@/lib/owner-overview";
import { formatAccountingParts, formatIsoToDdMmYyyy } from "@/lib/pdf-report";
import { getPharmacistPhotoByName } from "@/lib/pharmacists-config";
import { isPrescriptionFileUrl } from "@/lib/prescription-file";
import { getPrescriptionStatusMeta, isPdfAttachmentUrl, normalizePrescriptionStatus } from "@/lib/prescription-status";
import { findProductBySlug, getProductDetailMeta, toProductSlug } from "@/lib/product-details";
import { evaluatePromoCode } from "@/lib/promo";
import { getClientIp, isRateLimited } from "@/lib/rate-limit";
import { parseWibAsOfDate, parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";
import { formatActorRole } from "@/lib/security-log-server";
import type { SessionPayload } from "@/lib/session-token";
import { calculateGoSendShippingFee, getDeliveryMethodLabel, getGoSendFlatFee, isFreeShippingEligible } from "@/lib/shipping";
import { getSupabasePublicConfig, isMisconfiguredSecretInPublicKey } from "@/lib/supabase/config";
import { getSwrCache, invalidateSwrCache, setSwrCache } from "@/lib/swr-cache";
import type { CatalogProductDTO } from "@/types/hopecare";

beforeEach(resetFakes);

const product = (over: Partial<CatalogProductDTO> = {}) =>
  ({
    id: "p1", sku: "UJI-01", name: "Obat Uji (Tablet)", brand: "Uji", unit: "Strip 10", category: "Demam & Nyeri",
    drugClassification: "bebas", activeIngredient: null, indication: "Uji", symptomTags: ["demam"], imageUrl: null,
    stockQty: 20, sellPrice: 1000, ...over,
  }) as CatalogProductDTO;

describe("format", () => {
  it("memformat rupiah dan waktu WIB", () => {
    assert.equal(formatIDR(1234567), "Rp 1.234.567");
    assert.equal(formatIDR(NaN), "Rp 0");
    assert.equal(formatTimeWIB("2026-12-31T18:05:00Z"), "01.05 WIB");
    assert.match(formatDateTimeWIB("2026-12-31T18:05:00Z"), /01 Jan 2027/);
    assert.match(formatFullDateTimeWIB("2026-12-31T18:05:00Z"), /^Jumat.*01\.05 WIB$/);
  });
  it("memakai tanggal WIB dan kode acak pada nomor invoice & jurnal", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T18:00:00Z") });
    assert.match(generateInvoiceNumber("smg", "pos_offline"), /^POS\/20270101\/SMG\/[2-9A-HJ-NP-Z]{8}$/);
    assert.match(generateInvoiceNumber("yk", "web_online"), /^INV\/20270101\/YK\//);
    assert.match(generateJournalRef("RX", "bym"), /^RX-BYM-20270101-.{8}$/);
    assert.equal(new Set(Array.from({ length: 500 }, () => generateInvoiceNumber("SMG", "pos_offline"))).size, 500);
  });
  it("membaca array JSON tanpa crash", () => {
    assert.deepEqual(parseJsonArray('["a"]'), ["a"]);
    for (const bad of [null, "", "{", '{"a":1}']) assert.deepEqual(parseJsonArray(bad), []);
  });
});

describe("promo & ongkir", () => {
  it("menghitung tiap kode promo beserta batasnya", () => {
    assert.equal(evaluatePromoCode(" hopecare10 ", 50000).promo?.discount, 5000);
    assert.equal(evaluatePromoCode("HOPECARE10", 1_000_000).promo?.discount, 25000);
    assert.ok(evaluatePromoCode("SEHAT15", 99999).error);
    assert.equal(evaluatePromoCode("SEHAT15", 100000).promo?.discount, 15000);
    assert.equal(evaluatePromoCode("GRATISONGKIR", 4000).promo?.discount, 4000);
    for (const [code, sub] of [["", 1000], ["PALSU", 1000], ["SEHAT15", 0]] as const) assert.ok(evaluatePromoCode(code, sub).error);
  });
  it("menggratiskan GoSend mulai Rp 300.000", () => {
    assert.equal(calculateGoSendShippingFee(299999), 10000);
    assert.equal(calculateGoSendShippingFee(300000), 0);
    assert.equal(isFreeShippingEligible(299999), false);
    assert.equal(getDeliveryMethodLabel("GOSEND"), "GoSend");
    assert.equal(getDeliveryMethodLabel(null), "Pick Up");
  });
  it("mengabaikan tarif env yang tidak valid", () => {
    process.env.GOSEND_FLAT_FEE = "15000";
    assert.equal(getGoSendFlatFee(), 15000);
    for (const bad of ["-5", "abc", ""]) {
      process.env.GOSEND_FLAT_FEE = bad;
      assert.equal(getGoSendFlatFee(), 10000);
    }
  });
});

describe("callback URL", () => {
  it("menolak open redirect dan area internal", () => {
    for (const bad of ["https://evil.id", "//evil.id", "/\\evil.id", "/a\nb", "/admin", "/API/x", "/login?x=1", null]) {
      assert.equal(sanitizeCallbackUrl(bad), "/", String(bad));
    }
    assert.equal(sanitizeCallbackUrl("/checkout?x=1"), "/checkout?x=1");
    assert.equal(sanitizeCallbackUrl("/administrasi"), "/administrasi");
  });
  it("mengizinkan laporan hanya untuk peran yang berwenang", () => {
    assert.equal(sanitizeCallbackUrl("/laporan", "/", { role: "super_admin" }), "/laporan");
    assert.equal(sanitizeCallbackUrl("/laporan", "/", { role: "cashier_admin" }), "/");
    assert.equal(sanitizeLoginCallbackUrl("/admin/reports"), "/admin/reports");
    assert.equal(sanitizeLoginCallbackUrl("//evil.id/laporan"), "/");
    assert.equal(isReportRoute("/laporan-palsu"), false);
  });
});

describe("resep", () => {
  it("hanya menerima berkas resep milik sendiri", () => {
    const url = (p: string) => `/api/uploads/file?path=${encodeURIComponent(p)}`;
    assert.equal(isPrescriptionFileUrl(url("rx/u1/a.jpg"), "u1"), true);
    assert.equal(isPrescriptionFileUrl(url("rx/u2/a.jpg"), "u1"), false);
    assert.equal(isPrescriptionFileUrl(url("rx/u2/a.jpg"), null), true);
    for (const bad of [url("rx/u1/../u2/a.jpg"), "https://evil.id/a.jpg", "/api/uploads/file?path=%"]) assert.equal(isPrescriptionFileUrl(bad, "u1"), false);
  });
  it("menormalkan status resep", () => {
    assert.equal(normalizePrescriptionStatus(" pending "), "PENDING_APPROVAL");
    for (const s of ["NEED_DISCUSSION", "APPROVED", "REJECTED"]) assert.equal(getPrescriptionStatusMeta(s.toLowerCase()).status, s);
    assert.equal(getPrescriptionStatusMeta("ngawur").label, "Tanpa Resep");
  });
  it("mengenali PDF dan tidak crash pada URL rusak", () => {
    assert.equal(isPdfAttachmentUrl("/api/uploads/file?path=rx%2Fu1%2Fa.PDF"), true);
    assert.equal(isPdfAttachmentUrl("/a.jpg"), false);
    assert.equal(isPdfAttachmentUrl(null), false);
    assert.equal(isPdfAttachmentUrl("/diskon-50%.pdf"), true);
  });
});

describe("katalog", () => {
  it("menyaring gejala dengan benar", () => {
    assert.equal(matchesSymptomFilter(product(), "demam"), true);
    assert.equal(matchesSymptomFilter(product({ name: "Insto Tetes Mata" }), "demam"), false);
    for (const [key, tag] of [["batuk", "flu"], ["maag", "gerd"], ["alergi", "gatal"], ["vitamin", "imun"], ["hipertensi", "tensi"], ["lain", "lain"]]) {
      assert.equal(matchesSymptomFilter(product({ category: "X", symptomTags: [tag] }), key), true, key);
      assert.equal(matchesSymptomFilter(product({ category: "X", symptomTags: [] }), key), false, key);
    }
  });
  it("memberi label golongan dan stok", () => {
    assert.equal(getProductDisplayMeta(product({ drugClassification: "keras" })).isRx, true);
    assert.equal(getProductDisplayMeta(product({ drugClassification: "bebas_terbatas" })).label, "Bebas Terbatas");
    assert.equal(getProductDisplayMeta(product({ category: "Alat Kesehatan", unit: "Pcs" })).label, "Alat Kesehatan");
    assert.deepEqual([0, 14, 15].map((n) => getStockDisplayMeta(n, "Strip 10").status), ["out", "low", "in"]);
  });
  it("mencari produk lewat slug, SKU, atau id", () => {
    assert.equal(toProductSlug("Amoxicillin 500mg (Antibiotik)"), "amoxicillin-500mg-antibiotik");
    const list = [product()];
    for (const key of ["obat-uji-tablet", "uji-01", "p1"]) assert.equal(findProductBySlug(list, key)?.id, "p1");
    assert.equal(findProductBySlug(list, "tidak-ada"), null);
    assert.equal(getProductDetailMeta(product({ drugClassification: "keras" })).aturanPakai, "Sesuai resep dokter");
    assert.equal(getProductDetailMeta(product({ sku: "PCT-500MG-01" })).kemasan, "Strip 10 Tablet");
  });
});

describe("owner overview", () => {
  it("menghitung metrik dan mengurutkan cabang", () => {
    const base = { branchCode: "X", isOpen: true, previousTransactions: 1 };
    const d = owner.computeOwnerOverviewMetrics([
      { ...base, branchId: "a", branchName: "A", revenue: 100, previousRevenue: 0, cogs: 50, transactions: 2 },
      { ...base, branchId: "b", branchName: "B", revenue: 300, previousRevenue: 200, cogs: 150, transactions: 2 },
    ]);
    assert.deepEqual(d.branches.map((b) => b.branchId), ["b", "a"]);
    assert.equal(d.branches[0].contributionPct, 75);
    assert.equal(d.grossMarginPct, 50);
    assert.equal(d.consolidatedAov, 100);
    assert.equal(d.revenueMomPct, 100);
    assert.equal(d.branches[1].momGrowthPct, null);
  });
  it("aman untuk data kosong (tidak ada NaN)", () => {
    const d = owner.computeOwnerOverviewMetrics([]);
    assert.deepEqual([d.totalRevenue, d.grossMarginPct, d.consolidatedAov, d.revenueMomPct], [0, 0, 0, null]);
  });
  it("memformat angka ringkas", () => {
    assert.equal(owner.formatCompactIDR(1_500_000_000), "Rp 1,50 Miliar");
    assert.equal(owner.formatCompactIDR(-2_500_000), "-Rp 2,5 Jt");
    assert.equal(owner.formatCompactIDR(999), "Rp 999");
    assert.equal(owner.formatExactIDR(-1500), "-Rp 1.500");
    assert.equal(owner.formatPercentID(12.34, true), "+12,3%");
    assert.equal(owner.getRangeMeta("year").label, "Tahun Ini");
  });
});

describe("laporan", () => {
  it("memakai batas hari WIB", () => {
    const r = parseWibDateRange("2026-12-01", "2026-12-31");
    assert.equal(r.start.toISOString(), "2026-11-30T17:00:00.000Z");
    assert.equal(r.end.toISOString(), "2026-12-31T16:59:59.999Z");
    assert.equal(parseWibAsOfDate("2026-12-31").asOf.toISOString(), "2026-12-31T16:59:59.999Z");
  });
  it("memakai bulan berjalan bila tanggal tidak valid", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T18:00:00Z") });
    const r = parseWibDateRange("31/12/2026", null);
    assert.deepEqual([r.startDate, r.endDate], ["2027-01-01", "2027-01-01"]);
  });
  it("membatasi cakupan cabang per peran", () => {
    const as = (role: string) => ({ role }) as SessionPayload;
    assert.equal(resolveReportBranchScope(as("super_admin"), "all").branchId, undefined);
    assert.equal(resolveReportBranchScope(as("accounting_staff"), "b1").branchId, "b1");
    assert.equal(resolveReportBranchScope(as("cashier_admin"), "b1").errorResponse?.status, 403);
  });
  it("memformat angka PDF", () => {
    assert.equal(formatIsoToDdMmYyyy("2026-12-31"), "31/12/2026");
    assert.deepEqual(formatAccountingParts(-1500), { prefix: "-Rp", numberText: "1.500,00" });
    assert.equal(formatAccountingParts(0).numberText, "-");
  });
});

describe("Google OAuth", () => {
  const payload = { state: "s", codeVerifier: "v" } as Parameters<typeof oauth.signOAuthStatePayload>[0];
  it("menolak state yang diubah atau kedaluwarsa", () => {
    const token = oauth.signOAuthStatePayload(payload);
    assert.equal(oauth.verifyOAuthStateToken(token)?.state, "s");
    assert.equal(oauth.verifyOAuthStateToken(`x${token}`), null);
    assert.equal(oauth.verifyOAuthStateToken(oauth.signOAuthStatePayload(payload, -10)), null);
    assert.equal(oauth.verifyOAuthStateToken("ngawur"), null);
  });
  it("menyusun URL otorisasi", () => {
    const { codeChallenge } = oauth.generatePkcePair();
    const url = new URL(oauth.buildGoogleAuthorizationUrl({ clientId: "c", redirectUri: "http://x/cb", state: "s", codeChallenge }));
    assert.equal(url.searchParams.get("code_challenge"), codeChallenge);
    assert.throws(() => oauth.getGoogleClientConfig(), /NOT_CONFIGURED/);
  });
});

describe("utilitas lain", () => {
  it("membatasi permintaan per jendela waktu", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
    assert.deepEqual([1, 2, 3].map(() => isRateLimited("k", 2)), [false, false, true]);
    t.mock.timers.tick(60_001);
    assert.equal(isRateLimited("k", 2), false);
    assert.equal(getClientIp(new Request("http://x", { headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" } })), "1.1.1.1");
  });
  it("menyimpan dan membuang cache", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
    setSwrCache("a:1", 1);
    setSwrCache("b:1", 2);
    invalidateSwrCache("a:");
    assert.deepEqual([getSwrCache("a:1"), getSwrCache("b:1")], [null, 2]);
    t.mock.timers.tick(1001);
    assert.equal(getSwrCache("b:1", { maxAgeMs: 1000 }), null);
  });
  it("tidak pernah memakai secret key Supabase di browser", (t) => {
    t.mock.method(console, "error", () => {});
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_secret_abc";
    assert.equal(getSupabasePublicConfig(), null);
    assert.equal(isMisconfiguredSecretInPublicKey(), true);
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_abc";
    assert.equal(getSupabasePublicConfig()?.key, "sb_publishable_abc");
    process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "";
  });
  it("data cabang, apoteker, dan peran", () => {
    assert.equal(formatWhatsappWaMe("0812-3456"), "628123456");
    assert.equal(formatWhatsappWaMe(""), "");
    assert.equal(new Set(OFFICIAL_BRANCHES.map((b) => b.code)).size, 3);
    assert.equal(getPharmacistPhotoByName("apt. Nadia"), "/images/pharmacists/nadia.webp");
    assert.equal(formatActorRole("cashier_admin"), "Kasir");
    assert.equal(formatActorRole(null), "Sistem");
  });
});
