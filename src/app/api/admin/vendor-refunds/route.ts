import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { generateJournalRef } from "@/lib/format";

const requestRefundSchema = z.object({
  vendorPurchaseId: z.string().min(1),
  qty: z.number().int().positive("Kuantitas retur minimal 1 unit"),
  refundReason: z
    .string()
    .trim()
    .min(3, "Alasan refund wajib diisi minimal 3 karakter"),
  refundDate: z.string().optional().nullable(),
  referenceNotes: z.string().trim().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = requestRefundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data pengajuan refund tidak valid.",
        },
        { status: 400 }
      );
    }

    const { vendorPurchaseId, qty, refundReason, refundDate, referenceNotes } =
      parsed.data;

    const purchase = await prisma.vendorPurchase.findUnique({
      where: { id: vendorPurchaseId },
      include: {
        branch: { select: { id: true, code: true } },
        refunds: true,
      },
    });

    if (!purchase) {
      return NextResponse.json(
        { error: "Transaksi pembelian vendor tidak ditemukan." },
        { status: 404 }
      );
    }

    const branchErr = assertBranchAccess(session, purchase.branchId);
    if (branchErr) return branchErr;

    const hasPending = purchase.refunds.some(
      (r) => r.status === "PENDING_REFUND_APPROVAL"
    );
    if (hasPending) {
      return NextResponse.json(
        {
          error:
            "Transaksi pembelian ini sudah memiliki pengajuan refund yang menunggu persetujuan Admin.",
        },
        { status: 400 }
      );
    }

    const remainingQty = purchase.qty - purchase.refundedQty;
    if (remainingQty <= 0) {
      return NextResponse.json(
        { error: "Seluruh item pada pembelian vendor ini sudah direfund." },
        { status: 400 }
      );
    }
    if (qty > remainingQty) {
      return NextResponse.json(
        {
          error: `Kuantitas retur (${qty}) melebihi sisa item yang dapat direfund (${remainingQty}).`,
        },
        { status: 400 }
      );
    }

    const parsedDate = refundDate ? new Date(refundDate) : new Date();
    const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const refundAmount = qty * purchase.unitBuyPrice;
    const refundRef = generateJournalRef("RTV", purchase.branch.code);

    const created = await prisma.$transaction(async (tx) => {
      const refund = await tx.vendorRefund.create({
        data: {
          refundRef,
          vendorPurchaseId: purchase.id,
          branchId: purchase.branchId,
          productId: purchase.productId,
          qty,
          unitBuyPrice: purchase.unitBuyPrice,
          refundAmount,
          refundReason,
          refundDate: validDate,
          referenceNotes: referenceNotes || null,
          status: "PENDING_REFUND_APPROVAL",
          requestedBy: session.name,
          requestedById: session.userId,
        },
      });

      await tx.vendorPurchase.update({
        where: { id: purchase.id },
        data: { refundStatus: "PENDING_REFUND_APPROVAL" },
      });

      return refund;
    });

    return NextResponse.json(
      {
        message: `Pengajuan refund vendor ${refundRef} dikirim dan menunggu persetujuan Admin.`,
        refund: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/vendor-refunds error:", error);
    return NextResponse.json(
      { error: "Gagal mengajukan refund pembelian vendor." },
      { status: 500 }
    );
  }
}
