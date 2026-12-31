import { db, dbCalls, resetFakes } from "./setup";
import { loginAs } from "./helpers";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { COA } from "@/lib/accounting";
import { GET as getLedger } from "@/app/api/admin/reports/general-ledger/route";
import { GET as getJournal } from "@/app/api/admin/journals/[id]/route";

const line = (id: string, debit: number, credit: number) => ({
  id,
  journalEntryId: `entry-${id}`,
  debit,
  credit,
  memo: null,
  journalEntry: {
    date: new Date("2027-01-02T05:00:00.000Z"),
    entryNumber: `OP-${id}`,
    referenceType: "EXPENSE",
    referenceId: null,
    isCorrection: false,
    description: "Uji",
    branch: { id: "b1", code: "SMG", shortName: "Semarang" },
    partner: { name: "PT Uji" },
  },
});

describe("GET /api/admin/reports/general-ledger", () => {
  let wheres: Array<Record<string, never>> = [];

  beforeEach(async () => {
    resetFakes();
    wheres = [];
    await loginAs("accounting_staff");
    db["account.findMany"] = () => Object.values(COA).map((a) => ({ ...a, id: a.code }));
    db["journalLine.aggregate"] = ({ where }) => {
      wheres.push(where);
      return { _sum: { debit: 7000, credit: 2000 } };
    };
    db["journalLine.findMany"] = ({ where }) => {
      wheres.push(where);
      return [line("1", 1500, 0), line("2", 0, 4000)];
    };
  });
  const load = async (qs: string) => {
    const res = await getLedger(
      new NextRequest(`http://localhost/api/admin/reports/general-ledger?startDate=2027-01-01&endDate=2027-01-31&${qs}`)
    );
    return { status: res.status, json: await res.json() };
  };

  it("menghitung saldo berjalan akun bersaldo normal debit", async () => {
    const { json } = await load("accountCode=1-101");
    assert.equal(json.openingBalance, 5000);
    assert.deepEqual(json.rows.map((r: { runningBalance: number }) => r.runningBalance), [6500, 2500]);
    assert.deepEqual([json.totalDebit, json.totalCredit, json.closingBalance], [1500, 4000, 2500]);
    assert.equal(json.rows[0].journalEntryId, "entry-1");
  });
  it("membalik arah saldo untuk akun bersaldo normal kredit", async () => {
    const { json } = await load("accountCode=2-101");
    assert.equal(json.openingBalance, -5000);
    assert.deepEqual(json.rows.map((r: { runningBalance: number }) => r.runningBalance), [-6500, -2500]);
  });
  it("tidak menghitung draft dan membatasi akun, cabang, serta periode WIB", async () => {
    await load("accountCode=1-101&branchId=b1");
    assert.equal(wheres.length, 2);
    for (const w of wheres as unknown as Array<{ account: unknown; journalEntry: Record<string, unknown> }>) {
      assert.deepEqual(w.account, { code: "1-101" });
      assert.deepEqual(w.journalEntry.status, { in: ["POSTED", "REVERSED"] });
      assert.equal(w.journalEntry.branchId, "b1");
    }
    const dates = JSON.stringify(wheres);
    assert.match(dates, /"lt":"2026-12-31T17:00:00.000Z"/);
    assert.match(dates, /"lte":"2027-01-31T16:59:59.999Z"/);
  });
  it("merangkum semua akun dengan saldo debit dikurangi kredit", async () => {
    const groups: Array<{ journalEntry: Record<string, unknown> }> = [];
    db["journalLine.groupBy"] = ({ where }) => {
      groups.push(where);
      return groups.length === 1
        ? [{ accountId: "1-101", _sum: { debit: 5000, credit: 0 } }, { accountId: "3-101", _sum: { debit: 0, credit: 5000 } }]
        : [{ accountId: "1-101", _sum: { debit: 0, credit: 400 } }, { accountId: "5-201", _sum: { debit: 400, credit: 0 } }];
    };
    db["journalEntry.count"] = ({ where }) => {
      assert.equal(where.status, "DRAFT");
      return 2;
    };
    const { status, json } = await load("journalType=OP");
    assert.equal(status, 200, JSON.stringify(json));
    assert.equal(json.draftCount, 2);
    const balances = json.accounts.map((a: Record<string, unknown>) => [a.code, a.openingBalance, a.closingBalance]);
    assert.deepEqual(balances, [["1-101", 5000, 4600], ["3-101", -5000, -5000], ["5-201", 0, 400]]);
    for (const g of groups) {
      assert.deepEqual(g.journalEntry.status, { in: ["POSTED", "REVERSED"] });
      assert.equal(g.journalEntry.journalType, "OP");
    }
  });
  it("mengirim mutasi semua akun sekaligus beserta rekanannya", async () => {
    db["journalLine.findMany"] = () => [{ ...line("1", 1500, 0), account: { code: "1-101" } }];
    const { json } = await load("lines=all");
    assert.deepEqual([json.rows[0].accountCode, json.rows[0].partnerName], ["1-101", "PT Uji"]);
  });
  it("menolak akun yang tidak ada", async () => {
    assert.equal((await load("accountCode=9-999")).status, 404);
  });
});

describe("GET /api/admin/journals/[id]", () => {
  beforeEach(resetFakes);
  const load = (id: string) =>
    getJournal(new NextRequest(`http://localhost/api/admin/journals/${id}`), { params: Promise.resolve({ id }) });

  it("mengembalikan jurnal beserta barisnya", async () => {
    await loginAs("accounting_staff");
    db["journalEntry.findUnique"] = ({ where }) => ({ id: where.id, branchId: "b1", lines: [] });
    const res = await load("j1");
    assert.equal(res.status, 200);
    assert.equal((await res.json()).entry.id, "j1");
  });
  it("404 bila tidak ada, dan tertutup untuk kasir", async () => {
    await loginAs("accounting_staff");
    db["journalEntry.findUnique"] = () => null;
    assert.equal((await load("x")).status, 404);
    resetFakes();
    await loginAs("cashier_admin");
    assert.equal((await load("x")).status, 403);
    assert.ok(!dbCalls.includes("journalEntry.findUnique"));
  });
});
