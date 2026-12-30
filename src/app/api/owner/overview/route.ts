import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import {
  getRangeMeta,
  type OwnerDateRange,
  type OwnerOverviewApiResponse,
  type RawBranchRevenueRecord,
} from "@/lib/owner-overview";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseOwnerRange(input: string | null): OwnerDateRange {
  if (
    input === "7d" ||
    input === "30d" ||
    input === "quarter" ||
    input === "year"
  ) {
    return input;
  }
  return "30d";
}

function wibMidnight(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day) - WIB_OFFSET_MS);
}

function getDateWindows(range: OwnerDateRange): {
  currentStart: Date;
  currentEnd: Date;
  prevStart: Date;
  prevEnd: Date;
} {
  const now = new Date();
  const currentEnd = now;

  if (range === "7d") {
    const currentStart = new Date(now.getTime() - 7 * DAY_MS);
    const prevEnd = new Date(currentStart.getTime() - 1);
    const prevStart = new Date(currentStart.getTime() - 7 * DAY_MS);
    return { currentStart, currentEnd, prevStart, prevEnd };
  }

  if (range === "30d") {
    const currentStart = new Date(now.getTime() - 30 * DAY_MS);
    const prevEnd = new Date(currentStart.getTime() - 1);
    const prevStart = new Date(currentStart.getTime() - 30 * DAY_MS);
    return { currentStart, currentEnd, prevStart, prevEnd };
  }

  const wibNow = new Date(now.getTime() + WIB_OFFSET_MS);
  const wibYear = wibNow.getUTCFullYear();
  const wibMonth = wibNow.getUTCMonth();

  if (range === "quarter") {
    const qStartMonth = Math.floor(wibMonth / 3) * 3;
    const currentStart = wibMidnight(wibYear, qStartMonth, 1);
    const prevQuarterStart = wibMidnight(
      qStartMonth === 0 ? wibYear - 1 : wibYear,
      (qStartMonth + 9) % 12,
      1
    );
    const elapsedMs = Math.max(currentEnd.getTime() - currentStart.getTime(), 1000);
    const prevEnd = new Date(
      Math.min(currentStart.getTime() - 1, prevQuarterStart.getTime() + elapsedMs)
    );
    return { currentStart, currentEnd, prevStart: prevQuarterStart, prevEnd };
  }

  // "year"
  const currentStart = wibMidnight(wibYear, 0, 1);
  const prevYearStart = wibMidnight(wibYear - 1, 0, 1);
  const elapsedMs = Math.max(currentEnd.getTime() - currentStart.getTime(), 1000);
  const prevEnd = new Date(
    Math.min(currentStart.getTime() - 1, prevYearStart.getTime() + elapsedMs)
  );
  return { currentStart, currentEnd, prevStart: prevYearStart, prevEnd };
}

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireRoles([
    "super_admin",
    "accounting_staff",
  ]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const range = parseOwnerRange(searchParams.get("range"));
  const branchIdParam = searchParams.get("branchId")?.trim() || "";
  const meta = getRangeMeta(range);

  try {
    const { currentStart, currentEnd, prevStart, prevEnd } =
      getDateWindows(range);

    const [dbBranches, currentTx, prevTx, currentReturns, prevReturns] =
      await Promise.all([
        prisma.branch.findMany({
          select: {
            id: true,
            code: true,
            shortName: true,
            isCurrentlyOpen: true,
          },
          orderBy: { code: "asc" },
        }),
        prisma.transaction.findMany({
          where: {
            createdAt: { gte: currentStart, lte: currentEnd },
            status: { notIn: ["PENDING", "cancelled"] },
          },
          select: {
            branchId: true,
            totalSales: true,
            totalHpp: true,
          },
        }),
        prisma.transaction.findMany({
          where: {
            createdAt: { gte: prevStart, lte: prevEnd },
            status: { notIn: ["PENDING", "cancelled"] },
          },
          select: {
            branchId: true,
            totalSales: true,
          },
        }),
        prisma.salesReturn.findMany({
          where: {
            createdAt: { gte: currentStart, lte: currentEnd },
          },
          select: {
            branchId: true,
            returnNetAmount: true,
            cogsReversed: true,
          },
        }),
        prisma.salesReturn.findMany({
          where: {
            createdAt: { gte: prevStart, lte: prevEnd },
          },
          select: {
            branchId: true,
            returnNetAmount: true,
            cogsReversed: true,
          },
        }),
      ]);

    const currentAgg = new Map<
      string,
      { revenue: number; cogs: number; transactions: number }
    >();
    const prevAgg = new Map<
      string,
      { revenue: number; transactions: number }
    >();

    for (const tx of currentTx) {
      const acc = currentAgg.get(tx.branchId) ?? {
        revenue: 0,
        cogs: 0,
        transactions: 0,
      };
      acc.revenue += tx.totalSales;
      acc.cogs += tx.totalHpp;
      acc.transactions += 1;
      currentAgg.set(tx.branchId, acc);
    }

    for (const ret of currentReturns) {
      const acc = currentAgg.get(ret.branchId) ?? {
        revenue: 0,
        cogs: 0,
        transactions: 0,
      };
      acc.revenue -= ret.returnNetAmount;
      acc.cogs -= ret.cogsReversed;
      currentAgg.set(ret.branchId, acc);
    }

    for (const tx of prevTx) {
      const acc = prevAgg.get(tx.branchId) ?? {
        revenue: 0,
        transactions: 0,
      };
      acc.revenue += tx.totalSales;
      acc.transactions += 1;
      prevAgg.set(tx.branchId, acc);
    }

    for (const ret of prevReturns) {
      const acc = prevAgg.get(ret.branchId) ?? {
        revenue: 0,
        transactions: 0,
      };
      acc.revenue -= ret.returnNetAmount;
      prevAgg.set(ret.branchId, acc);
    }

    const allMapped: RawBranchRevenueRecord[] = dbBranches.map((b) => {
      const cur = currentAgg.get(b.id) ?? {
        revenue: 0,
        cogs: 0,
        transactions: 0,
      };
      const prv = prevAgg.get(b.id) ?? { revenue: 0, transactions: 0 };
      return {
        branchId: b.id,
        branchCode: b.code,
        branchName: b.shortName,
        isOpen: b.isCurrentlyOpen,
        revenue: Math.max(0, cur.revenue),
        previousRevenue: Math.max(0, prv.revenue),
        cogs: Math.max(0, cur.cogs),
        transactions: cur.transactions,
        previousTransactions: prv.transactions,
      };
    });

    const filtered = branchIdParam
      ? allMapped.filter((b) => b.branchId === branchIdParam)
      : allMapped;

    const payload: OwnerOverviewApiResponse = {
      source: "database",
      range,
      periodLabel: meta.label,
      comparisonLabel: meta.comparisonLabel,
      currentWindow: {
        start: currentStart.toISOString(),
        end: currentEnd.toISOString(),
      },
      previousWindow: {
        start: prevStart.toISOString(),
        end: prevEnd.toISOString(),
      },
      availableBranches: dbBranches.map((b) => ({
        id: b.id,
        code: b.code,
        name: b.shortName,
      })),
      branches: filtered,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("GET /api/owner/overview error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data overview pendapatan cabang." },
      { status: 500 }
    );
  }
}
