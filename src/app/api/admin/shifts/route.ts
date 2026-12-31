import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { computeShiftCashBreakdown } from "@/lib/shifts";

const openShiftSchema = z.object({
  branchId: z.string().min(1),
  openingCash: z.number().int().min(0, "Kas awal tidak boleh negatif"),
  notes: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const requestedBranchId = searchParams.get("branchId");
    const branchId =
      session.role === "cashier_admin"
        ? session.branchId
        : requestedBranchId || session.branchId;

    if (!branchId) {
      return NextResponse.json(
        { error: "branchId diperlukan untuk memeriksa shift kasir." },
        { status: 400 }
      );
    }

    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    const [activeShift, recentShifts] = await Promise.all([
      prisma.cashierShift.findFirst({
        where: { branchId, status: "OPEN" },
        orderBy: { openedAt: "desc" },
      }),
      prisma.cashierShift.findMany({
        where: { branchId, status: "CLOSED" },
        orderBy: { closedAt: "desc" },
        take: 10,
      }),
    ]);

    let activeBreakdown = null;
    if (activeShift) {
      activeBreakdown = await computeShiftCashBreakdown(
        branchId,
        activeShift.openedAt,
        null,
        activeShift.openingCash
      );
    }

    return NextResponse.json({
      activeShift: activeShift
        ? {
            ...activeShift,
            expectedCash: activeBreakdown?.expectedCash ?? activeShift.openingCash,
            breakdown: activeBreakdown,
          }
        : null,
      activeBreakdown,
      recentShifts,
    });
  } catch (error) {
    console.error("GET /api/admin/shifts error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data shift kasir" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = openShiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data buka shift tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, openingCash, notes } = parsed.data;
    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const existingOpen = await prisma.cashierShift.findFirst({
      where: { branchId, status: "OPEN" },
    });
    if (existingOpen) {
      return NextResponse.json(
        {
          error: `Sudah ada shift aktif atas nama ${existingOpen.cashierName} di cabang ini. Tutup shift aktif terlebih dahulu.`,
        },
        { status: 400 }
      );
    }

    const shift = await prisma.cashierShift.create({
      data: {
        branchId,
        cashierName: session.name,
        openingCash,
        expectedCash: openingCash,
        status: "OPEN",
        notes: notes?.trim() || null,
      },
    });

    return NextResponse.json(
      {
        message: `Shift kasir dibuka oleh ${session.name}`,
        shift: {
          ...shift,
          breakdown: {
            openingCash,
            cashSales: 0,
            cashReturns: 0,
            cashReceivablePayments: 0,
            cashRestocks: 0,
            cashCancellations: 0,
            expectedCash: openingCash,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/shifts error:", error);
    return NextResponse.json({ error: "Gagal membuka shift kasir" }, { status: 500 });
  }
}
