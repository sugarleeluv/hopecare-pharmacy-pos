import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import {
  postVendorRefundJournal,
  recordStockMovement,
} from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const reviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  rejectionNote: z.string().trim().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Aksi persetujuan refund tidak valid." },
        { status: 400 }
      );
    }

    const { action, rejectionNote } = parsed.data;

    if (action === "REJECT" && (!rejectionNote || rejectionNote.length < 3)) {
      return NextResponse.json(
        { error: "Catatan penolakan wajib diisi minimal 3 karakter." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const refund = await tx.vendorRefund.findUnique({
          where: { id },
          include: {
            vendorPurchase: true,
            product: { select: { id: true, name: true } },
          },
        });

        if (!refund) {
          throw new Error("NOT_FOUND:Pengajuan refund vendor tidak ditemukan.");
        }

        if (refund.status !== "PENDING_REFUND_APPROVAL") {
          throw new Error(
            "ALREADY_REVIEWED:Pengajuan refund ini sudah diproses sebelumnya."
          );
        }

        // SoD (Maker-Checker): requester cannot review their own refund (except Super Admin)
        if (session.role !== "super_admin") {
          const isMaker = Boolean(
            (refund.requestedById && refund.requestedById === session.userId) ||
              (!refund.requestedById && refund.requestedBy === session.name)
          );
          if (isMaker) {
            throw new Error(
              "FORBIDDEN:Segregation of Duties (Maker-Checker): Pemohon refund tidak dapat menyetujui atau menolak pengajuannya sendiri."
            );
          }
        }

        const purchase = refund.vendorPurchase;

        if (action === "REJECT") {
          const updatedRefund = await tx.vendorRefund.update({
            where: { id: refund.id },
            data: {
              status: "REJECTED",
              rejectionNote: rejectionNote!,
              reviewedBy: session.name,
              reviewedById: session.userId,
              reviewedAt: new Date(),
            },
          });

          await tx.vendorPurchase.update({
            where: { id: purchase.id },
            data: {
              refundStatus:
                purchase.refundedQty > 0 ? "PARTIALLY_REFUNDED" : "REJECTED",
            },
          });

          return {
            message: `Pengajuan refund ${refund.refundRef} ditolak.`,
            refund: updatedRefund,
          };
        }

        // APPROVE: Prevent double-refund & decrement inventory atomically
        if (purchase.refundedQty + refund.qty > purchase.qty) {
          throw new Error(
            "DOUBLE_REFUND:Kuantitas refund melebihi total pembelian vendor."
          );
        }

        const stockUpdated = await tx.branchInventory.updateMany({
          where: {
            branchId: refund.branchId,
            productId: refund.productId,
            stockQty: { gte: refund.qty },
          },
          data: {
            stockQty: { decrement: refund.qty },
          },
        });

        if (stockUpdated.count === 0) {
          throw new Error(
            `STOCK_ERROR:Stok ${refund.product.name} di cabang tidak mencukupi untuk retur ke vendor (${refund.qty} unit).`
          );
        }

        await recordStockMovement(tx, {
          branchId: refund.branchId,
          productId: refund.productId,
          type: "RETURN",
          qtyOut: refund.qty,
          unitCost: refund.unitBuyPrice,
          referenceId: refund.refundRef,
          notes: `Retur Pembelian ke ${purchase.supplierName}: ${refund.refundReason}`,
          skipInventoryUpdate: true,
        });

        const payMethod = (
          purchase.paymentMethod === "kas" ||
          purchase.paymentMethod === "bank" ||
          purchase.paymentMethod === "utang"
            ? purchase.paymentMethod
            : "bank"
        ) as "kas" | "bank" | "utang";

        const journalEntry = await postVendorRefundJournal(tx, {
          refundRef: refund.refundRef,
          branchId: refund.branchId,
          paymentMethod: payMethod,
          refundAmount: refund.refundAmount,
          productName: refund.product.name,
          qty: refund.qty,
          supplierName: purchase.supplierName,
          reason: refund.refundReason,
          reviewedBy: session.name,
          createdById: session.userId,
        });

        const nextRefundedQty = purchase.refundedQty + refund.qty;
        const nextStatus =
          nextRefundedQty >= purchase.qty ? "REFUNDED" : "PARTIALLY_REFUNDED";

        const updatedRefund = await tx.vendorRefund.update({
          where: { id: refund.id },
          data: {
            status: "APPROVED",
            reviewedBy: session.name,
            reviewedById: session.userId,
            reviewedAt: new Date(),
            journalEntryId: journalEntry.id,
          },
        });

        await tx.vendorPurchase.update({
          where: { id: purchase.id },
          data: {
            refundedQty: nextRefundedQty,
            refundedAmount: purchase.refundedAmount + refund.refundAmount,
            refundStatus: nextStatus,
          },
        });

        return {
          message: `Refund vendor ${refund.refundRef} disetujui (${nextStatus}). Stok dikurangi & jurnal pengembalian dana tercatat.`,
          refund: updatedRefund,
        };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action:
          action === "APPROVE"
            ? `Menyetujui Refund Vendor ${result.refund.refundRef}`
            : `Menolak Refund Vendor ${result.refund.refundRef}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          refundId: result.refund.id,
          refundRef: result.refund.refundRef,
          action,
          amount: result.refund.refundAmount,
          rejectionNote: rejectionNote ?? null,
        },
      },
      request
    );

    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("FORBIDDEN:")) {
      return NextResponse.json(
        { error: msg.replace("FORBIDDEN:", "") },
        { status: 403 }
      );
    }
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json(
        { error: msg.replace("NOT_FOUND:", "") },
        { status: 404 }
      );
    }
    if (
      msg.startsWith("ALREADY_REVIEWED:") ||
      msg.startsWith("DOUBLE_REFUND:") ||
      msg.startsWith("STOCK_ERROR:")
    ) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/vendor-refunds/[id]/review error:", error);
    return NextResponse.json(
      { error: "Gagal memproses persetujuan refund vendor." },
      { status: 500 }
    );
  }
}
