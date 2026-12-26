import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";

const cashTransferSchema = z.object({
  branchId: z.string().min(1),
  transferType: z.enum(["setor_tunai", "pencairan_qris"]),
  amount: z.number().int().positive("Nominal transfer kas harus lebih dari 0"),
  date: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

/**
 * POST /api/admin/cash-transfers
 * Transfer Kas operasional -> otomatis jurnal:
 * Debit 1-102 Bank/QRIS/Transfer vs Kredit 1-101 Kas Laci.
 */
export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = cashTransferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data transfer kas tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, transferType, amount, date, notes } = parsed.data;
    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const entryDate =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(`${date}T12:00:00.000+07:00`)
        : new Date();

    const title =
      transferType === "setor_tunai"
        ? "Setor Tunai Kas Laci ke Bank"
        : "Pencairan QRIS ke Rekening Bank";
    const description = notes?.trim() ? `${title} — ${notes.trim()}` : title;

    const journal = await prisma.$transaction(async (tx) => {
      return createBalancedJournal(tx, {
        date: entryDate,
        branchId,
        referenceType: "CREDIT_PAYMENT",
        journalType: "OP",
        status: "POSTED",
        description,
        createdBy: session.name,
        lines: [
          {
            accountCode: "1-102",
            debit: amount,
            credit: 0,
            memo: `${title} (Masuk Bank 1-102)`,
          },
          {
            accountCode: "1-101",
            debit: 0,
            credit: amount,
            memo: `${title} (Keluar Kas 1-101)`,
          },
        ],
      });
    });

    return NextResponse.json(
      {
        message: `${title} sebesar Rp ${amount.toLocaleString("id-ID")} tercatat (Auto-Jurnal ${journal.entryNumber}).`,
        journal,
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
    console.error("POST /api/admin/cash-transfers error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat transfer kas" },
      { status: 500 }
    );
  }
}
