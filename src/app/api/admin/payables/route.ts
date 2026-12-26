import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";
import { resolveReportBranchScope } from "@/lib/reports";

const payPayableSchema = z.object({
  vendorPurchaseId: z.string().min(1),
  amount: z.number().int().positive("Nominal pembayaran harus lebih dari 0"),
  paymentSource: z.enum(["kas", "bank"]),
  notes: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      searchParams.get("branchId")
    );
    if (branchErr) return branchErr;

    const where: Record<string, unknown> = {
      paymentMethod: "utang",
    };
    if (branchId) where.branchId = branchId;

    const purchases = await prisma.vendorPurchase.findMany({
      where,
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        product: { select: { id: true, sku: true, name: true, unit: true } },
        payablePayments: { orderBy: { paidAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });

    const rows = purchases.map((p) => {
      const netObligation = Math.max(0, p.totalCost - (p.refundedAmount ?? 0));
      const remaining = Math.max(0, netObligation - (p.paidAmount ?? 0));
      const computedStatus =
        remaining === 0 ? "PAID" : p.paidAmount > 0 ? "PARTIAL" : "UNPAID";
      return {
        ...p,
        netObligation,
        remaining,
        paymentStatus: computedStatus,
      };
    });

    const summary = {
      totalObligation: rows.reduce((s, r) => s + r.netObligation, 0),
      totalPaid: rows.reduce((s, r) => s + r.paidAmount, 0),
      totalRemaining: rows.reduce((s, r) => s + r.remaining, 0),
      unpaidCount: rows.filter((r) => r.remaining > 0).length,
    };

    return NextResponse.json({ summary, payables: rows });
  } catch (error) {
    console.error("GET /api/admin/payables error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar utang usaha PBF" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = payPayableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pelunasan utang tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { vendorPurchaseId, amount, paymentSource, notes } = parsed.data;
    const purchase = await prisma.vendorPurchase.findUnique({
      where: { id: vendorPurchaseId },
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
        { error: "Transaksi pembelian ini bukan pembelian kredit (utang)." },
        { status: 400 }
      );
    }

    const netObligation = Math.max(0, purchase.totalCost - (purchase.refundedAmount ?? 0));
    const remaining = Math.max(0, netObligation - (purchase.paidAmount ?? 0));
    if (remaining <= 0) {
      return NextResponse.json(
        { error: "Utang PBF untuk transaksi ini sudah lunas." },
        { status: 400 }
      );
    }
    if (amount > remaining) {
      return NextResponse.json(
        { error: `Nominal bayar melebihi sisa utang (Rp ${remaining.toLocaleString("id-ID")}).` },
        { status: 400 }
      );
    }

    const creditAccountCode = paymentSource === "kas" ? "1-101" : "1-102";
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
        description: `Pelunasan Utang PBF ${purchase.supplierName} (${purchase.purchaseRef} · ${purchase.product.name})${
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
            accountCode: creditAccountCode,
            debit: 0,
            credit: amount,
            memo: paymentSource === "kas" ? "Pembayaran via Kas Laci" : "Pembayaran via Bank/Transfer",
          },
        ],
      });

      return { payment, updatedPurchase, journal };
    });

    return NextResponse.json(
      {
        message: `Pelunasan utang ${purchase.supplierName} sebesar Rp ${amount.toLocaleString("id-ID")} tercatat (Jurnal ${result.journal.entryNumber}).`,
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
    console.error("POST /api/admin/payables error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pelunasan utang PBF" },
      { status: 500 }
    );
  }
}
