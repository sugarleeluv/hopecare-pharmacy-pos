import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";

const POSTED_STATUSES = ["POSTED", "REVERSED"];

const lineInclude = {
  journalEntry: {
    include: {
      branch: { select: { id: true, code: true, shortName: true } },
      partner: { select: { name: true } },
    },
  },
};

/**
 * GET /api/admin/reports/general-ledger
 * - tanpa parameter akun: ringkasan semua akun (saldo = debit - kredit, jadi totalnya 0 bila seimbang)
 * - lines=all: seluruh mutasi semua akun pada periode
 * - accountCode=1-101: mutasi satu akun dengan saldo berjalan menurut saldo normalnya
 */
export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      searchParams.get("branchId")
    );
    if (branchErr) return branchErr;

    const { start, end, startDate, endDate } = parseWibDateRange(
      searchParams.get("startDate"),
      searchParams.get("endDate")
    );

    const journalType = searchParams.get("journalType")?.trim().toUpperCase();
    const entryScope = {
      ...(branchId ? { branchId } : {}),
      ...(journalType && journalType !== "ALL" ? { journalType } : {}),
    };
    const before = { ...entryScope, status: { in: POSTED_STATUSES }, date: { lt: start } };
    const within = {
      ...entryScope,
      status: { in: POSTED_STATUSES },
      date: { gte: start, lte: end },
    };
    const lineOrder = [
      { journalEntry: { date: "asc" as const } },
      { journalEntry: { createdAt: "asc" as const } },
      { id: "asc" as const },
    ];
    const describe = (memo: string | null, description: string) =>
      memo ? `${description} — ${memo}` : description;

    const accountCode = searchParams.get("accountCode")?.trim();

    if (!accountCode && searchParams.get("lines") === "all") {
      const lines = await prisma.journalLine.findMany({
        where: { journalEntry: within },
        include: { ...lineInclude, account: { select: { code: true } } },
        orderBy: lineOrder,
      });
      return NextResponse.json({
        rows: lines.map((line) => ({
          id: line.id,
          accountCode: line.account.code,
          journalEntryId: line.journalEntryId,
          date: line.journalEntry.date,
          entryNumber: line.journalEntry.entryNumber,
          referenceId: line.journalEntry.referenceId,
          branchName: line.journalEntry.branch.shortName,
          partnerName: line.journalEntry.partner?.name ?? line.journalEntry.partnerName,
          description: describe(line.memo, line.journalEntry.description),
          debit: line.debit,
          credit: line.credit,
        })),
      });
    }

    if (!accountCode) {
      const [accounts, prior, period, draftCount] = await Promise.all([
        prisma.account.findMany({
          select: { id: true, code: true, name: true },
          orderBy: { code: "asc" },
        }),
        prisma.journalLine.groupBy({
          by: ["accountId"],
          where: { journalEntry: before },
          _sum: { debit: true, credit: true },
        }),
        prisma.journalLine.groupBy({
          by: ["accountId"],
          where: { journalEntry: within },
          _sum: { debit: true, credit: true },
        }),
        prisma.journalEntry.count({
          where: { ...entryScope, status: "DRAFT", date: { lte: end } },
        }),
      ]);
      const priorById = new Map(prior.map((g) => [g.accountId, g._sum]));
      const periodById = new Map(period.map((g) => [g.accountId, g._sum]));

      return NextResponse.json({
        filters: { startDate, endDate, branchId: branchId ?? "all" },
        draftCount,
        accounts: accounts
          .filter((a) => priorById.has(a.id) || periodById.has(a.id))
          .map((a) => {
            const opening = priorById.get(a.id);
            const mutation = periodById.get(a.id);
            const openingBalance = (opening?.debit ?? 0) - (opening?.credit ?? 0);
            const totalDebit = mutation?.debit ?? 0;
            const totalCredit = mutation?.credit ?? 0;
            return {
              code: a.code,
              name: a.name,
              openingBalance,
              totalDebit,
              totalCredit,
              closingBalance: openingBalance + totalDebit - totalCredit,
            };
          }),
      });
    }

    // Paralel: tiap query ke database makan beberapa round trip
    const [accounts, prior, periodLines] = await Promise.all([
      prisma.account.findMany({ orderBy: { code: "asc" } }),
      prisma.journalLine.aggregate({
        where: { account: { code: accountCode }, journalEntry: before },
        _sum: { debit: true, credit: true },
      }),
      prisma.journalLine.findMany({
        where: { account: { code: accountCode }, journalEntry: within },
        include: lineInclude,
        orderBy: lineOrder,
      }),
    ]);

    const selectedAccount = accounts.find((a) => a.code === accountCode);
    if (!selectedAccount) {
      return NextResponse.json(
        { error: `Akun ${accountCode} tidak ditemukan di Bagan Akun.` },
        { status: 404 }
      );
    }

    const isDebitNormal = selectedAccount.normalBalance === "DEBIT";
    const priorNet = (prior._sum.debit ?? 0) - (prior._sum.credit ?? 0);
    const openingBalance = isDebitNormal ? priorNet : 0 - priorNet;

    let runningBalance = openingBalance;
    let totalDebit = 0;
    let totalCredit = 0;

    const rows = periodLines.map((line) => {
      totalDebit += line.debit;
      totalCredit += line.credit;
      const delta = isDebitNormal
        ? line.debit - line.credit
        : line.credit - line.debit;
      runningBalance += delta;

      return {
        id: line.id,
        journalEntryId: line.journalEntryId,
        date: line.journalEntry.date,
        entryNumber: line.journalEntry.entryNumber,
        referenceType: line.journalEntry.referenceType,
        referenceId: line.journalEntry.referenceId,
        isCorrection: line.journalEntry.isCorrection,
        branchCode: line.journalEntry.branch.code,
        branchName: line.journalEntry.branch.shortName,
        partnerName: line.journalEntry.partner?.name ?? line.journalEntry.partnerName,
        description: describe(line.memo, line.journalEntry.description),
        debit: line.debit,
        credit: line.credit,
        runningBalance,
      };
    });

    return NextResponse.json({
      filters: {
        startDate,
        endDate,
        branchId: branchId ?? "all",
        accountCode: selectedAccount.code,
      },
      accounts,
      account: selectedAccount,
      openingBalance,
      closingBalance: runningBalance,
      totalDebit,
      totalCredit,
      rows,
    });
  } catch (error) {
    console.error("GET /api/admin/reports/general-ledger error:", error);
    return NextResponse.json(
      { error: "Gagal memuat buku besar akun" },
      { status: 500 }
    );
  }
}
