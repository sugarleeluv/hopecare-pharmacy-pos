import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

const updateStatusSchema = z.object({
  status: z.enum([
    "pending_queue",
    "preparing",
    "ready",
    "completed",
    "scheduled_next_day",
    "cancelled",
  ]),
});

export async function PATCH(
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
    const existing = await prisma.transaction.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;

    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status transaksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { items: true },
    });

    return NextResponse.json({ transaction: updated });
  } catch (error) {
    console.error("PATCH /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan" },
      { status: 500 }
    );
  }
}
