import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { recordShiftVarianceJournal } from "@/lib/accounting";
import { computeShiftCashBreakdown } from "@/lib/shifts";

const closeShiftSchema = z.object({
  actualCash: z.number().int().min(0, "Kas fisik tidak boleh negatif"),
  notes: z.string().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = closeShiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data tutup shift tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const shift = await prisma.cashierShift.findUnique({ where: { id } });
    if (!shift) {
      return NextResponse.json({ error: "Shift kasir tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, shift.branchId);
    if (branchErr) return branchErr;

    if (shift.status === "CLOSED") {
      return NextResponse.json(
        { error: "Shift ini sudah ditutup sebelumnya." },
        { status: 400 }
      );
    }

    const closedAt = new Date();
    const breakdown = await computeShiftCashBreakdown(
      shift.branchId,
      shift.openedAt,
      closedAt,
      shift.openingCash
    );
    const { actualCash, notes } = parsed.data;
    const variance = actualCash - breakdown.expectedCash;

    const result = await prisma.$transaction(async (tx) => {
      let varianceJournal = null;
      if (variance !== 0) {
        varianceJournal = await recordShiftVarianceJournal(tx, {
          date: closedAt,
          branchId: shift.branchId,
          shiftId: shift.id,
          cashierName: shift.cashierName,
          expectedCash: breakdown.expectedCash,
          actualCash,
          createdBy: session.name,
        });
      }

      const updatedShift = await tx.cashierShift.update({
        where: { id: shift.id },
        data: {
          closedAt,
          expectedCash: breakdown.expectedCash,
          actualCash,
          variance,
          status: "CLOSED",
          notes: notes?.trim() || shift.notes,
        },
      });

      return { shift: updatedShift, varianceJournal, breakdown };
    });

    return NextResponse.json({
      message:
        variance === 0
          ? "Shift kasir berhasil ditutup. Kas laci sesuai (variance Rp 0)."
          : `Shift kasir ditutup dengan selisih kas ${variance > 0 ? "+" : ""}${variance}. Jurnal selisih (5-209) telah dicatat.`,
      ...result,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/shifts/[id]/close error:", error);
    return NextResponse.json({ error: "Gagal menutup shift kasir" }, { status: 500 });
  }
}
