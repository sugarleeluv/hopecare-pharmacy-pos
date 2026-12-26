import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";

const paymentSchema = z.object({
  amount: z.number().int().positive("Nominal pembayaran harus lebih dari 0"),
  paymentSource: z.enum(["kas", "bank"]),
  notes: z.string().optional().nullable(),
});

/**
 * POST /api/admin/vendor-purchases/[id]/payments
 * Pelunasan Utang PBF -> otomatis jurnal:
 * Debit 2-101 Utang Usaha vs Kredit 1-101 Kas Laci / 1-102 Bank/QRIS.
 */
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
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pembayaran utang PBF tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { amount, paymentSource, notes } = parsed.data;
    const purchase = await prisma.vendorPurchase.findUnique({
      where: { id },
      include: { product: { select: { name: true } } },
    });

    if (!purchase) {
      return NextResponse.json(
        { error: "Transaksi pembelian PBF tidak ditemukan" },
        { status: 404 }
      );
    }

    const branchErr = assertBranchAccess(session, purchase.branchId);
    if (branchErr) return branchErr;

    if (purchase.paymentMethod !== "utang") {
      return NextResponse.json(
        { error: "Transaksi ini bukan pembelian kredit PBF." },
        { status: 400 }
      );
    }

    const netObligation = Math.max(0, purchase.totalCost - (purchase.refundedAmount ?? 0));
    const remaining = Math.max(0, netObligation - (purchase.paidAmount ?? 0));
    if (remaining <= 0) {
      return NextResponse.json(
        { error: "Utang PBF untuk faktur ini sudah lunas." },
        { status: 400 }
      );
    }
    if (amount > remaining) {
      return NextResponse.json(
        { error: `Nominal melebihi sisa utang (Rp ${remaining.toLocaleString("id-ID")}).` },
        { status: 400 }
      );
    }

    const creditCode = paymentSource === "kas" ? "1-101" : "1-102";
    const newPaidAmount = purchase.paidAmount + amount;
    const newPaymentStatus = newPaidAmount >= netObligation ? "PAID" : "PARTIAL";

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.vendorPayablePayment.create({
        data: {
          vendorPurchaseId: purchase.id,
          amount,
          paymentSource,
          paidBy: session.name,
          notes: notes?.trim() || null,
        },
      });

      const updatedPurchase = await tx.vendorPurchase.update({
        where: { id: purchase.id },
        data: {
          paidAmount: newPaidAmount,
          paymentStatus: newPaymentStatus,
        },
      });

      const journal = await createBalancedJournal(tx, {
        date: new Date(),
        branchId: purchase.branchId,
        referenceType: "CREDIT_PAYMENT",
        referenceId: purchase.purchaseRef,
        journalType: "OP",
        status: "POSTED",
        description: `Bayar Utang PBF ${purchase.supplierName} (${purchase.purchaseRef} · ${purchase.product.name})${
          notes?.trim() ? ` — ${notes.trim()}` : ""
        }`,
        createdBy: session.name,
        lines: [
          {
            accountCode: "2-101",
            debit: amount,
            credit: 0,
            memo: `Pelunasan Utang ${purchase.supplierName}`,
          },
          {
            accountCode: creditCode,
            debit: 0,
            credit: amount,
            memo:
              paymentSource === "kas"
                ? "Pembayaran via Kas Laci (1-101)"
                : "Pembayaran via Bank/Transfer (1-102)",
          },
        ],
      });

      return { payment, updatedPurchase, journal };
    });

    return NextResponse.json(
      {
        message: `Pembayaran utang ${purchase.supplierName} Rp ${amount.toLocaleString("id-ID")} berhasil (Auto-Jurnal ${result.journal.entryNumber}).`,
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/vendor-purchases/[id]/payments error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pembayaran utang PBF" },
      { status: 500 }
    );
  }
}
