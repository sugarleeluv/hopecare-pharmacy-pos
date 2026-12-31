import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const correctionLineSchema = z.object({
  accountCode: z.string().min(2),
  debit: z.number().int().min(0),
  credit: z.number().int().min(0),
  memo: z.string().optional(),
});

const reverseSchema = z.object({
  cancelReason: z.string().min(5, "Alasan pembatalan/koreksi minimal 5 karakter"),
  mode: z.enum(["REVERSE_ONLY", "CORRECT_REPOST"]).optional().default("REVERSE_ONLY"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
  description: z.string().min(3, "Keterangan jurnal minimal 3 karakter").optional(),
  partnerId: z.string().nullable().optional(),
  lines: z.array(correctionLineSchema).min(2).optional(),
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
    const parsed = reverseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data koreksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const target = await prisma.journalEntry.findUnique({
      where: { id },
      include: {
        lines: { include: { account: true } },
      },
    });

    if (!target) {
      return NextResponse.json({ error: "Jurnal tidak ditemukan" }, { status: 404 });
    }
    if (target.status === "REVERSED") {
      return NextResponse.json(
        { error: "Jurnal ini sudah dibatalkan (REVERSED) sebelumnya." },
        { status: 400 }
      );
    }

    const branchErr = assertBranchAccess(session, target.branchId);
    if (branchErr) return branchErr;

    // SoD (Maker-Checker): maker cannot reverse their own journal (except Super Admin)
    if (session.role !== "super_admin") {
      const isMaker = Boolean(
        (target.createdById && target.createdById === session.userId) ||
          (!target.createdById && target.createdBy === session.name)
      );
      if (isMaker) {
        return NextResponse.json(
          {
            error:
              "Segregation of Duties (Maker-Checker): Pembuat jurnal tidak dapat membatalkan (reverse) jurnalnya sendiri.",
          },
          { status: 403 }
        );
      }
    }

    const { cancelReason, mode, date, description, partnerId, lines } = parsed.data;
    const reason = cancelReason.trim();
    const correctionDate = date ? new Date(`${date}T12:00:00.000+07:00`) : new Date();

    const hasCustomLines = Array.isArray(lines) && lines.length > 0;
    if (mode === "CORRECT_REPOST" || hasCustomLines) {
      if (!lines || lines.length < 2) {
        return NextResponse.json(
          { error: "Jurnal koreksi/pembalik minimal harus memiliki 2 baris akun." },
          { status: 400 }
        );
      }
      let sumDebit = 0;
      let sumCredit = 0;
      for (const l of lines) {
        if ((l.debit > 0 && l.credit > 0) || (l.debit === 0 && l.credit === 0)) {
          return NextResponse.json(
            { error: "Setiap baris harus mengisi salah satu Debit atau Kredit (> 0)." },
            { status: 400 }
          );
        }
        sumDebit += l.debit;
        sumCredit += l.credit;
      }
      if (sumDebit <= 0 || sumDebit !== sumCredit) {
        return NextResponse.json(
          { error: "Total Debit dan Total Kredit harus seimbang." },
          { status: 400 }
        );
      }
    }

    let resolvedPartnerId: string | null = target.partnerId;
    let resolvedPartnerName: string | null = target.partnerName;
    if (partnerId !== undefined) {
      if (partnerId) {
        const partner = await prisma.partner.findUnique({
          where: { id: partnerId },
          select: { id: true, name: true },
        });
        resolvedPartnerId = partner?.id ?? null;
        resolvedPartnerName = partner?.name ?? null;
      } else {
        resolvedPartnerId = null;
        resolvedPartnerName = null;
      }
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const claim = await tx.journalEntry.updateMany({
          where: { id: target.id, status: { not: "REVERSED" } },
          data: { status: "REVERSED", cancelReason: reason },
        });
        if (claim.count === 0) {
          throw new Error("JOURNAL_INVALID:Jurnal ini sudah dibatalkan (REVERSED) sebelumnya.");
        }

        const reversalLines =
          mode === "REVERSE_ONLY" && hasCustomLines && lines
            ? lines.map((l) => ({
                accountCode: l.accountCode,
                debit: l.debit,
                credit: l.credit,
                memo: l.memo?.trim() || `Reversal ${target.entryNumber}`,
              }))
            : target.lines.map((l) => ({
                accountCode: l.account.code,
                debit: l.credit,
                credit: l.debit,
                memo: `Reversal ${target.entryNumber}`,
              }));

        const reversal = await createBalancedJournal(tx, {
          date: correctionDate,
          branchId: target.branchId,
          referenceType: "CORRECTION",
          referenceId: target.entryNumber,
          journalType: "JK",
          status: "POSTED",
          correctedJournalId: target.id,
          partnerId: resolvedPartnerId,
          partnerName: resolvedPartnerName,
          isCorrection: true,
          description: `[Pembalik ${target.entryNumber}] ${reason}`,
          createdBy: session.name,
          createdById: session.userId,
          postedById: session.userId,
          lines: reversalLines,
        });

        let correctedEntry = null;
        if (mode === "CORRECT_REPOST" && lines) {
          correctedEntry = await createBalancedJournal(tx, {
            date: correctionDate,
            branchId: target.branchId,
            referenceType: "CORRECTION",
            referenceId: target.entryNumber,
            journalType: "JK",
            status: "POSTED",
            correctedJournalId: target.id,
            partnerId: resolvedPartnerId,
            partnerName: resolvedPartnerName,
            isCorrection: true,
            description: description?.trim()
              ? `[Koreksi ${target.entryNumber}] ${description.trim()}`
              : `[Koreksi ${target.entryNumber}] ${reason}`,
            createdBy: session.name,
            createdById: session.userId,
            postedById: session.userId,
            lines: lines.map((l) => ({
              accountCode: l.accountCode,
              debit: l.debit,
              credit: l.credit,
              memo: l.memo?.trim() || `Koreksi ${target.entryNumber}`,
            })),
          });
        }

        return { reversal, correctedEntry };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Membatalkan / Reversal Jurnal ${target.entryNumber}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          originalJournalId: target.id,
          originalEntryNumber: target.entryNumber,
          reversalEntryNumber: result.reversal.entryNumber,
          correctedEntryNumber: result.correctedEntry?.entryNumber ?? null,
          mode,
          reason,
        },
      },
      request
    );

    return NextResponse.json({
      message: result.correctedEntry
        ? `Jurnal ${target.entryNumber} dibatalkan dan diganti dengan jurnal koreksi ${result.correctedEntry.entryNumber}.`
        : `Jurnal ${target.entryNumber} dibatalkan dengan jurnal pembalik ${result.reversal.entryNumber}.`,
      reversal: result.reversal,
      correctedEntry: result.correctedEntry,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/journals/[id]/reverse error:", error);
    return NextResponse.json(
      { error: msg || "Gagal membatalkan / membalik jurnal" },
      { status: 500 }
    );
  }
}
