import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";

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

    const accounts = await prisma.account.findMany({
      orderBy: { code: "asc" },
    });

    const requestedCode = searchParams.get("accountCode")?.trim();
    const selectedAccount =
      accounts.find((a) => a.code === requestedCode) ?? accounts[0] ?? null;

    if (!selectedAccount) {
      return NextResponse.json({
        filters: { startDate, endDate, branchId: branchId ?? "all", accountCode: "" },
        accounts: [],
        account: null,
        openingBalance: 0,
        closingBalance: 0,
        totalDebit: 0,
        totalCredit: 0,
        rows: [],
      });
    }

    const branchFilter = branchId ? { branchId } : {};

    const [priorLines, periodLines] = await Promise.all([
      prisma.journalLine.findMany({
        where: {
          accountId: selectedAccount.id,
          journalEntry: {
            ...branchFilter,
            status: { in: ["POSTED", "REVERSED"] },
            date: { lt: start },
          },
        },
        select: { debit: true, credit: true },
      }),
      prisma.journalLine.findMany({
        where: {
          accountId: selectedAccount.id,
          journalEntry: {
            ...branchFilter,
            status: { in: ["POSTED", "REVERSED"] },
            date: { gte: start, lte: end },
          },
        },
        include: {
          journalEntry: {
            include: {
              branch: { select: { id: true, code: true, shortName: true } },
            },
          },
        },
        orderBy: [
          { journalEntry: { date: "asc" } },
          { journalEntry: { createdAt: "asc" } },
          { id: "asc" },
        ],
      }),
    ]);

    const isDebitNormal = selectedAccount.normalBalance === "DEBIT";
    let openingBalance = 0;
    for (const pl of priorLines) {
      openingBalance += isDebitNormal ? pl.debit - pl.credit : pl.credit - pl.debit;
    }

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
        date: line.journalEntry.date,
        entryNumber: line.journalEntry.entryNumber,
        referenceType: line.journalEntry.referenceType,
        referenceId: line.journalEntry.referenceId,
        isCorrection: line.journalEntry.isCorrection,
        branchCode: line.journalEntry.branch.code,
        branchName: line.journalEntry.branch.shortName,
        description: line.memo
          ? `${line.journalEntry.description} — ${line.memo}`
          : line.journalEntry.description,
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
