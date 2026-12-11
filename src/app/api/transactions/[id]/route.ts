import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { postSalePerpetualJournals } from "@/lib/accounting";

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
    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status transaksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const nextStatus = parsed.data.status;

    const existingPreCheck = await prisma.transaction.findUnique({
      where: { id },
      select: { id: true, branchId: true, status: true },
    });
    if (!existingPreCheck) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, existingPreCheck.branchId);
    if (branchErr) return branchErr;

    if (existingPreCheck.status === "cancelled") {
      return NextResponse.json(
        { error: "Transaksi yang sudah dibatalkan tidak dapat diubah statusnya." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({
        where: { id },
        include: {
          items: true,
          accountingJournals: true,
        },
      });

      if (!existing) {
        throw new Error("NOT_FOUND");
      }
      if (existing.status === "cancelled") {
        throw new Error("ALREADY_CANCELLED");
      }
      if (existing.status === nextStatus) {
        return existing;
      }

      // Transition to completed: post deferred cash_counter perpetual journals if not yet posted
      if (
        nextStatus === "completed" &&
        existing.paymentMethod === "cash_counter" &&
        existing.accountingJournals.length === 0
      ) {
        const productRevenue = Math.max(0, existing.subtotal - existing.discount);
        const shippingAndPackagingRevenue = existing.shippingFee + existing.packagingFee;

        await postSalePerpetualJournals(tx, {
          journalRef: existing.invoiceNumber,
          branchId: existing.branchId,
          transactionId: existing.id,
          paymentMethod: existing.paymentMethod,
          productRevenue,
          shippingAndPackagingRevenue,
          totalSales: existing.totalSales,
          totalHpp: existing.totalHpp,
          descriptionPrefix: `Pelunasan Kasir Click & Collect - ${existing.customerName}`,
        });
      }

      // Transition to cancelled: restore branch stock & create reversal journals if already journaled
      if (nextStatus === "cancelled") {
        for (const item of existing.items) {
          await tx.branchInventory.updateMany({
            where: {
              branchId: existing.branchId,
              productId: item.productId,
            },
            data: {
              stockQty: { increment: item.qty },
            },
          });
        }

        if (existing.accountingJournals.length > 0) {
          const reversalDate = new Date();
          await tx.accountingJournal.createMany({
            data: existing.accountingJournals.map((j) => ({
              journalRef: `REV-${existing.invoiceNumber}`,
              branchId: j.branchId,
              transactionId: existing.id,
              entryDate: reversalDate,
              accountCode: j.accountCode,
              accountName: j.accountName,
              debit: j.credit,
              credit: j.debit,
              description: `Reversal Pembatalan (${existing.invoiceNumber}) - ${j.description}`,
              entryType: "reversal",
            })),
          });
        }
      }

      return tx.transaction.update({
        where: { id },
        data: { status: nextStatus },
        include: { items: true },
      });
    });

    return NextResponse.json({ transaction: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    if (msg === "ALREADY_CANCELLED") {
      return NextResponse.json(
        { error: "Transaksi yang sudah dibatalkan tidak dapat diubah statusnya." },
        { status: 400 }
      );
    }
    console.error("PATCH /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan" },
      { status: 500 }
    );
  }
}
