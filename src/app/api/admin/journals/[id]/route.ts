import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { assertPeriodOpen } from "@/lib/accounting";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const updateDraftSchema = z.object({
  action: z.enum(["update", "post"]).default("update"),
  branchId: z.string().min(1).optional(),
  date: z.string().optional().nullable(),
  referenceId: z.string().optional().nullable(),
  description: z.string().min(4).optional(),
  partnerId: z.string().optional().nullable(),
  partnerName: z.string().optional().nullable(),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(1),
        debit: z.number().int().min(0),
        credit: z.number().int().min(0),
        memo: z.string().optional().nullable(),
      })
    )
    .min(2)
    .optional(),
});

/** GET /api/admin/journals/[id] — satu jurnal lengkap, dipakai saat membuka detail dari Buku Besar. */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const entry = await prisma.journalEntry.findUnique({
      where: { id },
      include: {
        branch: { select: { id: true, code: true, shortName: true } },
        partner: { select: { id: true, code: true, name: true, type: true } },
        correctedJournal: { select: { id: true, entryNumber: true, status: true } },
        lines: {
          include: {
            account: { select: { code: true, name: true, category: true } },
          },
        },
      },
    });
    if (!entry) {
      return NextResponse.json({ error: "Jurnal tidak ditemukan" }, { status: 404 });
    }

    const branchErr = assertBranchAccess(session, entry.branchId);
    if (branchErr) return branchErr;

    return NextResponse.json({ entry });
  } catch (error) {
    console.error("GET /api/admin/journals/[id] error:", error);
    return NextResponse.json({ error: "Gagal memuat detail jurnal" }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/journals/[id]
 * CRUD ketat: HANYA jurnal berstatus DRAFT yang boleh diedit atau direkam (DRAFT -> POSTED).
 */
export async function PATCH(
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
    const existing = await prisma.journalEntry.findUnique({
      where: { id },
      include: { lines: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Jurnal tidak ditemukan" }, { status: 404 });
    }
    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        {
          error:
            "Jurnal yang sudah POSTED atau REVERSED dikunci mati. Gunakan fitur Buat Jurnal Koreksi (JK).",
        },
        { status: 400 }
      );
    }

    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;

    const body = await request.json();
    const parsed = updateDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data pembaruan draft tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // SoD (Maker-Checker): maker cannot post their own journal (except Super Admin)
    if (data.action === "post" && session.role !== "super_admin") {
      const isMaker = Boolean(
        (existing.createdById && existing.createdById === session.userId) ||
          (!existing.createdById && existing.createdBy === session.name)
      );
      if (isMaker) {
        return NextResponse.json(
          {
            error:
              "Segregation of Duties (Maker-Checker): Pembuat jurnal tidak dapat memposting jurnalnya sendiri.",
          },
          { status: 403 }
        );
      }
    }

    const nextDate =
      data.date && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
        ? new Date(`${data.date}T12:00:00.000+07:00`)
        : existing.date;
    const nextBranchId = data.branchId || existing.branchId;

    const updated = await prisma.$transaction(async (tx) => {
      await assertPeriodOpen(tx, nextDate, nextBranchId, false);

      if (data.lines) {
        const filtered = data.lines.filter((l) => l.debit > 0 || l.credit > 0);
        for (const l of filtered) {
          if (l.debit > 0 && l.credit > 0) {
            throw new Error(
              `JOURNAL_INVALID:Satu baris akun (${l.accountCode}) tidak boleh mengisi Debit dan Kredit sekaligus.`
            );
          }
        }
        const sumD = filtered.reduce((s, l) => s + l.debit, 0);
        const sumC = filtered.reduce((s, l) => s + l.credit, 0);
        if (filtered.length < 2 || sumD <= 0 || sumD !== sumC) {
          throw new Error(
            "JOURNAL_UNBALANCED:Total Debit dan Kredit harus seimbang dan lebih dari Rp 0."
          );
        }

        const codes = Array.from(new Set(filtered.map((l) => l.accountCode)));
        const accs = await tx.account.findMany({
          where: { code: { in: codes } },
          select: { id: true, code: true },
        });
        const accMap = new Map(accs.map((a) => [a.code, a.id]));
        for (const l of filtered) {
          if (!accMap.has(l.accountCode)) {
            throw new Error(
              `JOURNAL_INVALID:Kode akun ${l.accountCode} tidak ditemukan.`
            );
          }
        }

        const isPosting = data.action === "post";
        const claimed = await tx.journalEntry.updateMany({
          where: { id: existing.id, status: "DRAFT" },
          data: {
            branchId: nextBranchId,
            date: nextDate,
            referenceId:
              data.referenceId !== undefined
                ? data.referenceId?.trim() || null
                : existing.referenceId,
            description: data.description
              ? data.description.trim()
              : existing.description,
            partnerId:
              data.partnerId !== undefined ? data.partnerId || null : existing.partnerId,
            partnerName:
              data.partnerName !== undefined
                ? data.partnerName?.trim() || null
                : existing.partnerName,
            status: isPosting ? "POSTED" : "DRAFT",
            postedAt: isPosting ? new Date() : existing.postedAt,
            postedBy: isPosting ? session.name : existing.postedBy,
            postedById: isPosting ? session.userId : existing.postedById,
            validatedAt: isPosting ? new Date() : existing.validatedAt,
            validatedBy: isPosting ? session.name : existing.validatedBy,
            validatedById: isPosting ? session.userId : existing.validatedById,
          },
        });
        if (claimed.count === 0) {
          throw new Error(
            "JOURNAL_INVALID:Jurnal sudah diposting atau dibatalkan oleh pengguna lain."
          );
        }

        await tx.journalLine.deleteMany({ where: { journalEntryId: existing.id } });
        await tx.journalLine.createMany({
          data: filtered.map((l) => ({
            journalEntryId: existing.id,
            accountId: accMap.get(l.accountCode)!,
            debit: l.debit,
            credit: l.credit,
            memo: l.memo?.trim() || null,
          })),
        });
      } else {
        if (data.action === "post") {
          const currentLines = await tx.journalLine.findMany({
            where: { journalEntryId: existing.id },
            select: { debit: true, credit: true },
          });
          const sumD = currentLines.reduce((s, l) => s + l.debit, 0);
          const sumC = currentLines.reduce((s, l) => s + l.credit, 0);
          if (currentLines.length < 2 || sumD <= 0 || sumD !== sumC) {
            throw new Error(
              "JOURNAL_UNBALANCED:Baris jurnal tersimpan tidak seimbang dan tidak dapat diposting."
            );
          }
        }

        const isPosting = data.action === "post";
        const claimed = await tx.journalEntry.updateMany({
          where: { id: existing.id, status: "DRAFT" },
          data: {
            branchId: nextBranchId,
            date: nextDate,
            referenceId:
              data.referenceId !== undefined
                ? data.referenceId?.trim() || null
                : existing.referenceId,
            description: data.description
              ? data.description.trim()
              : existing.description,
            partnerId:
              data.partnerId !== undefined ? data.partnerId || null : existing.partnerId,
            partnerName:
              data.partnerName !== undefined
                ? data.partnerName?.trim() || null
                : existing.partnerName,
            status: isPosting ? "POSTED" : "DRAFT",
            postedAt: isPosting ? new Date() : existing.postedAt,
            postedBy: isPosting ? session.name : existing.postedBy,
            postedById: isPosting ? session.userId : existing.postedById,
            validatedAt: isPosting ? new Date() : existing.validatedAt,
            validatedBy: isPosting ? session.name : existing.validatedBy,
            validatedById: isPosting ? session.userId : existing.validatedById,
          },
        });
        if (claimed.count === 0) {
          throw new Error(
            "JOURNAL_INVALID:Jurnal sudah diposting atau dibatalkan oleh pengguna lain."
          );
        }
      }

      return tx.journalEntry.findUniqueOrThrow({
        where: { id: existing.id },
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
          lines: {
            include: { account: { select: { code: true, name: true, category: true } } },
          },
        },
      });
    });

    if (data.action === "post") {
      void recordSecurityLogServer(
        {
          module: "Keuangan",
          action: `Memposting Jurnal ${updated.entryNumber}`,
          severity: "warning",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: {
            journalId: updated.id,
            entryNumber: updated.entryNumber,
            createdBy: existing.createdBy ?? "—",
          },
        },
        request
      );
    }

    return NextResponse.json({
      message:
        data.action === "post"
          ? `Jurnal ${updated.entryNumber} berhasil direkam (POSTED).`
          : `Draft jurnal ${updated.entryNumber} berhasil diperbarui.`,
      entry: updated,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("PATCH /api/admin/journals/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui draft jurnal" }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/journals/[id]
 * CRUD ketat: HANYA jurnal berstatus DRAFT yang boleh dihapus permanen.
 */
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const existing = await prisma.journalEntry.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Jurnal tidak ditemukan" }, { status: 404 });
    }
    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Jurnal yang sudah POSTED atau REVERSED tidak boleh dihapus." },
        { status: 400 }
      );
    }

    const branchErr = assertBranchAccess(session, existing.branchId);
    if (branchErr) return branchErr;

    await prisma.journalEntry.delete({ where: { id: existing.id } });
    return NextResponse.json({
      message: `Draft jurnal ${existing.entryNumber} berhasil dihapus permanen.`,
    });
  } catch (error) {
    console.error("DELETE /api/admin/journals/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus draft jurnal" }, { status: 500 });
  }
}
