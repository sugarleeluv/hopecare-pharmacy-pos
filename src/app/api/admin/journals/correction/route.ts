import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";

const correctionSchema = z.object({
  branchId: z.string().min(1),
  date: z.string().optional().nullable(),
  referenceNote: z.string().optional().nullable(),
  description: z.string().min(5, "Deskripsi koreksi minimal 5 karakter"),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(1),
        debit: z.number().int().min(0),
        credit: z.number().int().min(0),
        memo: z.string().optional().nullable(),
      })
    )
    .min(2, "Jurnal koreksi minimal terdiri dari 2 baris akun (Debit & Kredit)"),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = correctionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data jurnal koreksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, date, referenceNote, description, lines } = parsed.data;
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

    const filteredLines = lines.filter((l) => l.debit > 0 || l.credit > 0);
    if (filteredLines.length < 2) {
      return NextResponse.json(
        { error: "Minimal 2 baris akun dengan nominal > 0 diperlukan." },
        { status: 400 }
      );
    }

    const fullDescription = referenceNote?.trim()
      ? `[Koreksi: ${referenceNote.trim()}] ${description.trim()}`
      : `[Koreksi Resmi] ${description.trim()}`;

    const effectiveStatus: "DRAFT" | "POSTED" =
      session.role === "accounting_staff" ? "DRAFT" : "POSTED";

    const entry = await prisma.$transaction(async (tx) => {
      return createBalancedJournal(tx, {
        date: entryDate,
        branchId,
        referenceType: "CORRECTION",
        referenceId: referenceNote?.trim() || null,
        status: effectiveStatus,
        description: fullDescription,
        isCorrection: true,
        createdBy: session.name,
        createdById: session.userId,
        postedById: effectiveStatus === "POSTED" ? session.userId : null,
        lines: filteredLines.map((l) => ({
          accountCode: l.accountCode,
          debit: l.debit,
          credit: l.credit,
          memo: l.memo?.trim() || null,
        })),
      });
    });

    return NextResponse.json(
      {
        message: `Jurnal koreksi ${entry.entryNumber} berhasil dicatat (${effectiveStatus}) dan seimbang.`,
        entry,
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
    console.error("POST /api/admin/journals/correction error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat jurnal koreksi" },
      { status: 500 }
    );
  }
}
