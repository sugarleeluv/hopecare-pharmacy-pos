import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { recordCreditPaymentJournal } from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const paymentSchema = z.object({
  amount: z.number().int().positive("Nominal pelunasan harus lebih dari 0"),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER"]),
  notes: z.string().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pembayaran piutang tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.receivable.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Data piutang tidak ditemukan" }, { status: 404 });
    }
    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;

    const remaining = existing.totalAmount - existing.paidAmount;
    if (remaining <= 0 || existing.status === "PAID") {
      return NextResponse.json(
        { error: "Piutang ini sudah berstatus LUNAS." },
        { status: 400 }
      );
    }

    const { amount, paymentMethod, notes } = parsed.data;
    if (session.role === "cashier_admin" && paymentMethod === "TRANSFER") {
      return NextResponse.json(
        {
          error:
            "Akses ditolak (Segregation of Duties): Pelunasan piutang via TRANSFER bank hanya dapat diproses oleh Staf Akuntansi atau Super Admin.",
        },
        { status: 403 }
      );
    }
    if (amount > remaining) {
      return NextResponse.json(
        { error: `Nominal pembayaran melebihi sisa piutang (${remaining}).` },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const nextPaid = existing.paidAmount + amount;
      const nextStatus = nextPaid >= existing.totalAmount ? "PAID" : "PARTIAL";
      const claim = await tx.receivable.updateMany({
        where: { id: existing.id, paidAmount: existing.paidAmount },
        data: { paidAmount: nextPaid, status: nextStatus },
      });
      if (claim.count === 0) {
        throw new Error("CONFLICT:Piutang ini baru saja diperbarui pengguna lain. Muat ulang lalu coba lagi.");
      }

      const payment = await tx.receivablePayment.create({
        data: {
          receivableId: existing.id,
          amount,
          paymentMethod,
          receivedBy: session.name,
          notes: notes?.trim() || null,
        },
      });

      const receivable = await tx.receivable.findUniqueOrThrow({
        where: { id: existing.id },
      });

      const journal = await recordCreditPaymentJournal(tx, {
        date: payment.paidAt,
        branchId: existing.branchId,
        receivablePaymentId: payment.id,
        clientName: existing.clientName,
        paymentMethod,
        amount,
        createdBy: session.name,
        createdById: session.userId,
      });

      return { payment, receivable, journal };
    });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Melunasi Piutang Usaha ${existing.clientName}`,
        severity: "info",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          receivableId: existing.id,
          paymentId: result.payment.id,
          amount,
          paymentMethod,
          status: result.receivable.status,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Pembayaran piutang ${existing.clientName} berhasil dicatat.`,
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
    console.error("POST /api/admin/receivables/[id]/payments error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pelunasan piutang" },
      { status: 500 }
    );
  }
}
