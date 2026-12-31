import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const paySchema = z.object({
  amount: z.number().int().positive("Nominal bayar harus lebih dari Rp 0"),
  paymentSource: z.enum(["1-101 Kas", "1-102 Bank", "kas", "bank"]),
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal bayar harus YYYY-MM-DD")
    .optional(),
  notes: z.string().max(300).optional().nullable(),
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
    const body = await request.json();
    const parsed = paySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data pelunasan tidak valid",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { amount, paymentSource, paidAt, notes } = parsed.data;
    const purchase = await prisma.vendorPurchase.findUnique({
      where: { id },
      include: {
        partner: { select: { id: true, name: true } },
      },
    });

    if (!purchase) {
      return NextResponse.json(
        { error: "Tagihan Utang PBF tidak ditemukan" },
        { status: 404 }
      );
    }

    const branchErr = assertBranchAccess(session, purchase.branchId);
    if (branchErr) return branchErr;

    if (purchase.paymentMethod !== "utang") {
      return NextResponse.json(
        { error: "Transaksi ini bukan tagihan pembelian kredit PBF." },
        { status: 400 }
      );
    }

    // SoD (Maker-Checker): creator of payable cannot pay it themselves (except Super Admin)
    if (session.role !== "super_admin") {
      const isMaker = Boolean(
        (purchase.createdById && purchase.createdById === session.userId) ||
          (!purchase.createdById && purchase.createdBy === session.name)
      );
      if (isMaker) {
        return NextResponse.json(
          {
            error:
              "Segregation of Duties (Maker-Checker): Pembuat tagihan utang PBF tidak dapat memproses pembayarannya sendiri.",
          },
          { status: 403 }
        );
      }
    }

    const totalAmount = Math.max(0, purchase.totalCost - (purchase.refundedAmount ?? 0));
    const remaining = Math.max(0, totalAmount - (purchase.paidAmount ?? 0));
    if (remaining <= 0) {
      return NextResponse.json(
        { error: "Tagihan PBF ini sudah lunas." },
        { status: 400 }
      );
    }
    if (amount > remaining) {
      return NextResponse.json(
        {
          error: `Nominal bayar melebihi sisa utang (Rp ${remaining.toLocaleString("id-ID")}).`,
        },
        { status: 400 }
      );
    }

    const isKas = paymentSource === "kas" || paymentSource === "1-101 Kas";
    const creditCode = isKas ? "1-101" : "1-102";
    const normalizedSourceLabel = isKas ? "1-101 Kas" : "1-102 Bank";
    const paidAtDate = paidAt ? new Date(`${paidAt}T12:00:00.000+07:00`) : new Date();
    const partnerName = purchase.partner?.name || purchase.supplierName;
    const newPaidAmount = purchase.paidAmount + amount;
    const newPaymentStatus = newPaidAmount >= totalAmount ? "PAID" : "PARTIAL";

    const result = await prisma.$transaction(
      async (tx) => {
        const claim = await tx.vendorPurchase.updateMany({
          where: {
            id: purchase.id,
            paidAmount: purchase.paidAmount,
            refundedAmount: purchase.refundedAmount,
          },
          data: { paidAmount: newPaidAmount, paymentStatus: newPaymentStatus },
        });
        if (claim.count === 0) {
          throw new Error("CONFLICT:Tagihan PBF ini baru saja diperbarui pengguna lain. Muat ulang lalu coba lagi.");
        }

        const payment = await tx.vendorPayablePayment.create({
          data: {
            vendorPurchaseId: purchase.id,
            amount,
            paymentSource: normalizedSourceLabel,
            paidAt: paidAtDate,
            paidBy: session.name,
            notes: notes?.trim() || null,
          },
        });

        const updatedPurchase = await tx.vendorPurchase.findUniqueOrThrow({
          where: { id: purchase.id },
        });

        const journal = await createBalancedJournal(tx, {
          date: paidAtDate,
          branchId: purchase.branchId,
          referenceType: "CREDIT_PAYMENT",
          referenceId: purchase.purchaseRef,
          journalType: "OP",
          status: "POSTED",
          partnerId: purchase.partnerId,
          partnerName,
          description: `Pelunasan Utang PBF ${purchase.purchaseRef} - ${partnerName}${
            notes?.trim() ? ` (${notes.trim()})` : ""
          }`,
          createdBy: session.name,
          createdById: session.userId,
          postedById: session.userId,
          lines: [
            {
              accountCode: "2-101",
              debit: amount,
              credit: 0,
              memo: `Pelunasan Utang PBF ${purchase.purchaseRef} - ${partnerName}`,
            },
            {
              accountCode: creditCode,
              debit: 0,
              credit: amount,
              memo: `Pembayaran via ${normalizedSourceLabel}`,
            },
          ],
        });

        return { payment, updatedPurchase, journal };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Melunasi Utang PBF ${purchase.purchaseRef}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          payableId: purchase.id,
          purchaseRef: purchase.purchaseRef,
          partnerName,
          amount,
          paymentSource: normalizedSourceLabel,
          newPaymentStatus,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Pelunasan Utang PBF ${purchase.purchaseRef} sebesar Rp ${amount.toLocaleString(
          "id-ID"
        )} berhasil (Auto-Jurnal ${result.journal.entryNumber}).`,
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: msg.slice("CONFLICT:".length) }, { status: 409 });
    }
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/accounting/payables/[id]/pay error:", error);
    return NextResponse.json(
      { error: "Gagal memproses pelunasan Utang PBF" },
      { status: 500 }
    );
  }
}
