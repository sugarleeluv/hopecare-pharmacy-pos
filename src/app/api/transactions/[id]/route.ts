import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import {
  createBalancedJournal,
  postSalePerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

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

// Tahap pesanan hanya boleh maju. Status di luar daftar ini (Hold, selesai, retur) hanya bisa dibatalkan.
const ORDER_STAGES = ["scheduled_next_day", "pending_queue", "preparing", "ready", "completed"];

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

    if (
      nextStatus === "cancelled" &&
      session.role === "cashier_admin" &&
      (existingPreCheck.status === "COMPLETED" ||
        existingPreCheck.status === "completed")
    ) {
      return NextResponse.json(
        {
          error:
            "Akses ditolak (Segregation of Duties): Kasir tidak dapat membatalkan transaksi yang sudah selesai (COMPLETED). Gunakan prosedur Retur atau hubungi Super Admin.",
        },
        { status: 403 }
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
      if (
        nextStatus === "cancelled" &&
        session.role === "cashier_admin" &&
        (existing.status === "COMPLETED" || existing.status === "completed")
      ) {
        throw new Error("FORBIDDEN_CANCEL");
      }
      if (existing.status === nextStatus) {
        return existing;
      }
      if (nextStatus === "cancelled") {
        if (existing.status === "RETURNED" || existing.status === "PARTIAL_RETURN") {
          throw new Error("INVALID_STATUS:Transaksi yang sudah diretur tidak dapat dibatalkan.");
        }
      } else if (
        !ORDER_STAGES.includes(existing.status) ||
        ORDER_STAGES.indexOf(nextStatus) < ORDER_STAGES.indexOf(existing.status)
      ) {
        throw new Error(
          existing.status === "PENDING"
            ? "INVALID_STATUS:Transaksi ditahan (Hold) harus dilanjutkan dan dibayar lewat Kasir POS."
            : "INVALID_STATUS:Status pesanan tidak dapat dimundurkan."
        );
      }

      // Klaim atomik agar dua permintaan bersamaan tidak sama-sama mengembalikan stok
      const claim = await tx.transaction.updateMany({
        where: { id, status: existing.status },
        data: { status: nextStatus },
      });
      if (claim.count === 0) {
        throw new Error(
          "INVALID_STATUS:Status pesanan baru saja diubah pengguna lain. Muat ulang halaman."
        );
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
          discountAmount: existing.discount,
          descriptionPrefix: `Pelunasan Kasir Click & Collect - ${existing.customerName}`,
          createdBy: session.name,
          createdById: session.userId,
        });
      }

      // Transition to cancelled: restore stock ONLY if not PENDING (Hold never decremented stock),
      // and reverse any non-reversed SALE journal entries cleanly.
      if (nextStatus === "cancelled") {
        if (existing.status !== "PENDING") {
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

            await recordStockMovement(tx, {
              branchId: existing.branchId,
              productId: item.productId,
              type: "RETURN",
              qtyIn: item.qty,
              unitCost: item.unitBuyHpp,
              referenceId: existing.invoiceNumber,
              notes: `Pembatalan pesanan (${existing.invoiceNumber})`,
              skipInventoryUpdate: true,
            });
          }
        }

        const originalEntries = await tx.journalEntry.findMany({
          where: {
            branchId: existing.branchId,
            referenceType: "SALE",
            referenceId: existing.id,
            status: { not: "REVERSED" },
          },
          include: {
            lines: { include: { account: true } },
          },
        });

        for (let idx = 0; idx < originalEntries.length; idx += 1) {
          const orig = originalEntries[idx];
          await tx.journalEntry.update({
            where: { id: orig.id },
            data: {
              status: "REVERSED",
              cancelReason: `Pembatalan transaksi ${existing.invoiceNumber}`,
            },
          });

          await createBalancedJournal(tx, {
            entryNumber: `REV-${orig.entryNumber}${idx > 0 ? `-${idx + 1}` : ""}`,
            date: new Date(),
            branchId: orig.branchId,
            referenceType: "CORRECTION",
            referenceId: existing.id,
            journalType: "JK",
            status: "POSTED",
            correctedJournalId: orig.id,
            isCorrection: true,
            description: `Reversal Pembatalan (${existing.invoiceNumber})`,
            createdBy: session.name,
            createdById: session.userId,
            lines: orig.lines.map((l) => ({
              accountCode: l.account.code,
              debit: l.credit,
              credit: l.debit,
              memo: l.memo ? `Reversal: ${l.memo}` : "Reversal pembatalan",
            })),
          });
        }

        if (existing.accountingJournals.length > 0 && originalEntries.length > 0) {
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

      return tx.transaction.findUniqueOrThrow({
        where: { id },
        include: { items: true },
      });
    },
    { maxWait: 15000, timeout: 30000 }
    );

    if (nextStatus === "cancelled") {
      void recordSecurityLogServer(
        {
          module: "Kasir POS",
          action: `Membatalkan Transaksi #${updated.invoiceNumber}`,
          severity: "warning",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: {
            transactionId: updated.id,
            invoiceNumber: updated.invoiceNumber,
            previousStatus: existingPreCheck.status,
            totalSales: updated.totalSales,
          },
        },
        request
      );
    }

    return NextResponse.json({ transaction: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "FORBIDDEN_CANCEL") {
      return NextResponse.json(
        {
          error:
            "Akses ditolak (Segregation of Duties): Kasir tidak dapat membatalkan transaksi yang sudah selesai (COMPLETED).",
        },
        { status: 403 }
      );
    }
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }
    if (msg === "ALREADY_CANCELLED") {
      return NextResponse.json(
        { error: "Transaksi yang sudah dibatalkan tidak dapat diubah statusnya." },
        { status: 400 }
      );
    }
    if (
      msg.startsWith("INVALID_STATUS:") ||
      msg.startsWith("PERIOD_CLOSED:") ||
      msg.startsWith("JOURNAL_")
    ) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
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

export async function DELETE(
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
    const existing = await prisma.transaction.findUnique({
      where: { id },
      select: { id: true, branchId: true, status: true, invoiceNumber: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
    }

    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;

    if (existing.status !== "PENDING") {
      return NextResponse.json(
        {
          error:
            "Hanya transaksi berstatus PENDING (Hold) yang dapat dihapus. Gunakan Retur untuk transaksi selesai.",
        },
        { status: 400 }
      );
    }

    await prisma.transaction.delete({ where: { id } });

    void recordSecurityLogServer(
      {
        module: "Kasir POS",
        action: `Menghapus Transaksi Ditahan #${existing.invoiceNumber}`,
        severity: "info",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          transactionId: existing.id,
          invoiceNumber: existing.invoiceNumber,
        },
      },
      request
    );

    return NextResponse.json({ message: "Transaksi ditahan berhasil dihapus." });
  } catch (error) {
    console.error("DELETE /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus transaksi ditahan" },
      { status: 500 }
    );
  }
}
