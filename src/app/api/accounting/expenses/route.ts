import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { postOperationalExpenseJournals } from "@/lib/accounting";
import { generateJournalRef } from "@/lib/format";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const createExpenseSchema = z.object({
  branchId: z.string().min(1),
  category: z.string().min(2, "Jenis beban operasional wajib diisi"),
  amount: z.number().int().positive("Nominal beban harus lebih dari 0"),
  paymentSource: z.enum(["kas", "bank", "1-101", "1-102"]),
  notes: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createExpenseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data beban operasional tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, category, amount, paymentSource, notes } = parsed.data;
    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;
    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const normalizedSource: "kas" | "bank" =
      paymentSource === "kas" || paymentSource === "1-101" ? "kas" : "bank";
    const journalRef = generateJournalRef("EXP", branch.code);

    const journals = await prisma.$transaction(async (tx) => {
      return postOperationalExpenseJournals(tx, {
        journalRef,
        branchId,
        paymentSource: normalizedSource,
        amount,
        category: category.trim(),
        notes: notes?.trim() || undefined,
        createdBy: session.name,
        createdById: session.userId,
      });
    });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Mencatat Beban Operasional: ${category.trim()}`,
        severity: "info",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          journalRef,
          branchId,
          category: category.trim(),
          amount,
          paymentSource: normalizedSource,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Beban operasional "${category}" berhasil dicatat dengan Auto-Jurnal (${journalRef})`,
        journalRef,
        journals,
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
    console.error("POST /api/accounting/expenses error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat beban operasional" },
      { status: 500 }
    );
  }
}
