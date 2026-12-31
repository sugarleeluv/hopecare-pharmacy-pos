import { cookieJar, db, resetFakes } from "./setup";
import { loginAs } from "./helpers";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { assertBranchAccess, clearSessionCookie, getAuthenticatedUser, hashPassword, requireRoles, setSessionCookie, verifyPassword } from "@/lib/auth";
import { STAFF_SESSION_COOKIE_NAME, signSessionToken, verifySessionToken, type SessionPayload } from "@/lib/session-token";
import { middleware } from "@/middleware";

beforeEach(resetFakes);
const payload = { userId: "u", name: "Ünï", email: "a@b.id", role: "cashier_admin" as const, branchId: "b1" };

describe("password & token", () => {
  it("memverifikasi password", async () => {
    const hash = hashPassword("rahasia");
    assert.equal(await verifyPassword("rahasia", hash), true);
    assert.equal(await verifyPassword("salah", hash), false);
    for (const bad of [null, "plain", "scrypt$x$"]) assert.equal(await verifyPassword("x", bad), false);
  });
  it("menolak token yang diubah atau kedaluwarsa", async () => {
    const token = await signSessionToken(payload);
    assert.equal((await verifySessionToken(token))?.name, "Ünï");
    const [, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, role: "super_admin", exp: 9e9 })).toString("base64url");
    for (const bad of [`${forged}.${sig}`, "a.b", "", null, await signSessionToken(payload, -5)]) assert.equal(await verifySessionToken(bad), null);
  });
  it("menulis dan menghapus cookie staf", async () => {
    await setSessionCookie(payload);
    assert.ok(cookieJar[STAFF_SESSION_COOKIE_NAME]);
    await clearSessionCookie("staff");
    assert.equal(cookieJar[STAFF_SESSION_COOKIE_NAME], "");
  });
});

describe("requireRoles", () => {
  const status = async () => (await requireRoles(["cashier_admin", "super_admin"])).errorResponse?.status ?? 200;
  it("mengikuti status akun terbaru di database", async () => {
    assert.equal(await status(), 401);
    await loginAs("cashier_admin");
    assert.equal(await status(), 200);
    await loginAs("cashier_admin", { isActive: false });
    assert.equal(await status(), 401);
    await loginAs("cashier_admin", { tokenVersion: 1 });
    assert.equal(await status(), 401);
    await loginAs("cashier_admin", { role: "pharmacist" });
    assert.equal(await status(), 403);
  });
  it("menolak saat status akun tidak bisa dipastikan", async (t) => {
    t.mock.method(console, "error", () => {});
    await loginAs("cashier_admin");
    db["user.findUnique"] = () => { throw new Error("db mati"); };
    assert.equal(await status(), 503);
  });
  it("tidak membocorkan hash password", async () => {
    await loginAs("cashier_admin", { passwordHash: "scrypt$rahasia" });
    db["branch.findMany"] = () => [];
    const user = await getAuthenticatedUser("staff");
    assert.equal(user?.hasPassword, true);
    assert.ok(!JSON.stringify(user).includes("rahasia"));
  });
  it("mengunci staf di cabangnya", () => {
    const as = (role: string, branchId: string | null) => ({ role, branchId }) as SessionPayload;
    assert.equal(assertBranchAccess(as("cashier_admin", "b1"), "b1"), null);
    assert.equal(assertBranchAccess(as("cashier_admin", "b1"), "b2")?.status, 403);
    assert.equal(assertBranchAccess(as("pharmacist", null), "b1")?.status, 403);
    assert.equal(assertBranchAccess(as("super_admin", null), "b2"), null);
  });
});

describe("middleware", () => {
  const visit = async (path: string, cookie = "") => {
    const res = await middleware(new NextRequest(`http://x${path}`, { headers: { cookie } }));
    const to = res.headers.get("location");
    return to ? to.replace("http://x", "") : "lanjut";
  };
  it("mengalihkan pengunjung tanpa sesi", async () => {
    assert.equal(await visit("/admin"), "/staff/login?next=%2Fadmin");
    assert.equal(await visit("/laporan"), "/login?callbackUrl=%2Flaporan");
    assert.match(await visit("/checkout"), /^\/login\?callbackUrl=%2Fcheckout&reason=checkout/);
    assert.match(await visit("/prescription-chat"), /^\/login/);
    assert.equal(await visit("/admin/login"), "/staff/login");
    assert.equal(await visit("/?code=abc"), "/auth/callback?code=abc");
    assert.equal(await visit("/"), "lanjut");
  });
  it("membedakan staf dan pelanggan", async () => {
    const customer = `hopecare_session=${await signSessionToken({ ...payload, role: "customer" })}`;
    const staff = `${STAFF_SESSION_COOKIE_NAME}=${await signSessionToken(payload)}`;
    assert.match(await visit("/owner/overview", customer), /authError=staff_only/);
    assert.equal(await visit("/profile", customer), "lanjut");
    assert.equal(await visit("/admin", staff), "lanjut");
    assert.match(await visit("/profile", staff), /^\/login/);
  });
});
