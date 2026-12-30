import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { resolveReportBranchScope } from "@/lib/reports";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const closePeriodSchema = z.object({
  branchId: z.string().min(1),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  action: z.enum(["close", "reopen"]).optional().default("close"),
});

function buildRecentMonthsWIB(count = 6): Array<{ year: number; month: number }> {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const baseYear = nowWib.getUTCFullYear();
  const baseMonth = nowWib.getUTCMonth() + 1;
  const list: Array<{ year: number; month: number }> = [];

  for (let i = 0; i < count; i++) {
    let m = baseMonth - i;
    let y = baseYear;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    list.push({ year: y, month: m });
  }
  return list;
}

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

    const targetBranchWhere = branchId ? { id: branchId } : {};

    const [branches, existingPeriods, accounts] = await Promise.all([
      prisma.branch.findMany({
        where: targetBranchWhere,
        select: { id: true, code: true, shortName: true, name: true },
        orderBy: { code: "asc" },
      }),
      prisma.accountingPeriod.findMany({
        where: branchId ? { branchId } : {},
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
        },
        orderBy: [{ year: "desc" }, { month: "desc" }],
      }),
      prisma.account.findMany({
        select: { id: true, code: true, name: true, category: true, normalBalance: true },
        orderBy: { code: "asc" },
      }),
    ]);

    const periodMap = new Map(
      existingPeriods.map((p) => [`${p.branchId}:${p.year}:${p.month}`, p])
    );

    const months = buildRecentMonthsWIB(6);
    const periodRows: Array<{
      id: string | null;
      branchId: string;
      branchCode: string;
      branchName: string;
      year: number;
      month: number;
      status: "OPEN" | "CLOSED";
      closedAt: Date | null;
      closedBy: string | null;
    }> = [];

    for (const m of months) {
      for (const b of branches) {
        const rec = periodMap.get(`${b.id}:${m.year}:${m.month}`);
        periodRows.push({
          id: rec?.id ?? null,
          branchId: b.id,
          branchCode: b.code,
          branchName: b.shortName,
          year: m.year,
          month: m.month,
          status: (rec?.status === "CLOSED" ? "CLOSED" : "OPEN") as "OPEN" | "CLOSED",
          closedAt: rec?.closedAt ?? null,
          closedBy: rec?.closedBy ?? null,
        });
      }
    }

    // Also include any older CLOSED periods outside the 6-month window
    for (const rec of existingPeriods) {
      const exists = periodRows.some(
        (r) =>
          r.branchId === rec.branchId &&
          r.year === rec.year &&
          r.month === rec.month
      );
      if (!exists) {
        periodRows.push({
          id: rec.id,
          branchId: rec.branchId,
          branchCode: rec.branch.code,
          branchName: rec.branch.shortName,
          year: rec.year,
          month: rec.month,
          status: rec.status === "CLOSED" ? "CLOSED" : "OPEN",
          closedAt: rec.closedAt,
          closedBy: rec.closedBy,
        });
      }
    }

    return NextResponse.json({
      periods: periodRows,
      accounts,
    });
  } catch (error) {
    console.error("GET /api/admin/periods error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar periode akuntansi" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = closePeriodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data penutupan periode tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, year, month, action } = parsed.data;
    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    if (action === "reopen") {
      const period = await prisma.accountingPeriod.upsert({
        where: {
          year_month_branchId: { year, month, branchId },
        },
        update: {
          status: "OPEN",
          closedAt: null,
          closedBy: null,
          closedById: null,
        },
        create: {
          year,
          month,
          branchId,
          status: "OPEN",
          closedAt: null,
          closedBy: null,
          closedById: null,
        },
      });

      void recordSecurityLogServer(
        {
          module: "Keuangan",
          action: `Membuka kembali Periode Akuntansi ${String(month).padStart(2, "0")}/${year} (${branch.shortName})`,
          severity: "critical",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: { branchId, year, month, periodId: period.id },
        },
        request
      );

      return NextResponse.json({
        message: `Periode ${String(month).padStart(2, "0")}/${year} cabang ${
          branch.shortName
        } berhasil dibuka kembali (OPEN). Transaksi baru kini dapat diproses.`,
        period,
      });
    }

    const monthStartStr = `${year}-${String(month).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const monthEndStr = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    const start = new Date(`${monthStartStr}T00:00:00.000+07:00`);
    const end = new Date(`${monthEndStr}T23:59:59.999+07:00`);

    const period = await prisma.$transaction(async (tx) => {
      const existing = await tx.accountingPeriod.findUnique({
        where: {
          year_month_branchId: { year, month, branchId },
        },
      });
      if (existing?.status === "CLOSED") {
        throw new Error(
          `PERIOD_ERROR:Periode ${month}/${year} cabang ${branch.shortName} sudah berstatus CLOSED.`
        );
      }

      // Verify trial balance equilibrium in that period before closing
      const lineSums = await tx.journalLine.aggregate({
        where: {
          journalEntry: {
            branchId,
            date: { gte: start, lte: end },
          },
        },
        _sum: { debit: true, credit: true },
      });

      const d = lineSums._sum.debit ?? 0;
      const c = lineSums._sum.credit ?? 0;
      if (d !== c) {
        throw new Error(
          `PERIOD_ERROR:Periode ${month}/${year} tidak dapat ditutup karena jurnal belum seimbang (selisih ${Math.abs(
            d - c
          )}).`
        );
      }

      return tx.accountingPeriod.upsert({
        where: {
          year_month_branchId: { year, month, branchId },
        },
        update: {
          status: "CLOSED",
          closedAt: new Date(),
          closedBy: session.name,
          closedById: session.userId,
        },
        create: {
          year,
          month,
          branchId,
          status: "CLOSED",
          closedAt: new Date(),
          closedBy: session.name,
          closedById: session.userId,
        },
      });
    });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Menutup Periode Akuntansi ${String(month).padStart(2, "0")}/${year} (${branch.shortName})`,
        severity: "critical",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: { branchId, year, month, periodId: period.id },
      },
      request
    );

    return NextResponse.json({
      message: `Periode ${String(month).padStart(2, "0")}/${year} cabang ${
        branch.shortName
      } resmi ditutup (CLOSED). Mutasi baru pada bulan ini kini terkunci.`,
      period,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_ERROR:")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/periods error:", error);
    return NextResponse.json(
      { error: "Gagal menutup periode akuntansi" },
      { status: 500 }
    );
  }
}
