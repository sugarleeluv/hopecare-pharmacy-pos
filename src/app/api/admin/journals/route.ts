import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";
import { parseWibDateRange, resolveReportBranchScope } from "@/lib/reports";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const manualJournalSchema = z.object({
  branchId: z.string().min(1),
  date: z.string().optional().nullable(),
  referenceId: z.string().optional().nullable(),
  description: z.string().min(4, "Deskripsi jurnal minimal 4 karakter"),
  partnerId: z.string().optional().nullable(),
  partnerName: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "POSTED"]).default("DRAFT"),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(1),
        debit: z.number().int().min(0),
        credit: z.number().int().min(0),
        memo: z.string().optional().nullable(),
      })
    )
    .min(2, "Minimal 2 baris akun (Debit & Kredit)"),
});

/**
 * GET /api/admin/journals
 * Daftar Entri Jurnal (Hybrid Auto-Posted + Manual JU + Koreksi JK).
 * - branchId === "all" atau kosong -> tidak memfilter branchId.
 * - from/to atau startDate/endDate -> mencakup 00:00:00 sampai 23:59:59 WIB.
 * - tipe === "ALL" dan status === "ALL" -> tidak memfilter journalType maupun status.
 * - RBAC: ["accounting_staff", "super_admin"].
 */
export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawBranch = searchParams.get("branchId");
    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      rawBranch
    );
    if (branchErr) return branchErr;

    const fromParam = searchParams.get("from") || searchParams.get("startDate");
    const toParam = searchParams.get("to") || searchParams.get("endDate");
    const { start, end, startDate, endDate } = parseWibDateRange(fromParam, toParam);

    const journalType = (
      searchParams.get("journalType") ||
      searchParams.get("type") ||
      "ALL"
    ).toUpperCase();
    const status = (searchParams.get("status") || "ALL").toUpperCase();
    const search = (searchParams.get("q") || searchParams.get("search") || "").trim();

    const where: Record<string, unknown> = {
      date: { gte: start, lte: end },
    };

    if (branchId && branchId !== "all") {
      where.branchId = branchId;
    }
    if (journalType && journalType !== "ALL") {
      where.journalType = journalType;
    }
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { entryNumber: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { referenceId: { contains: search, mode: "insensitive" } },
        { partnerName: { contains: search, mode: "insensitive" } },
      ];
    }

    const entries = await prisma.journalEntry.findMany({
      where,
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
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 300,
    });

    const summary = {
      total: entries.length,
      posted: entries.filter((e) => e.status === "POSTED").length,
      draft: entries.filter((e) => e.status === "DRAFT").length,
      reversed: entries.filter((e) => e.status === "REVERSED").length,
      unvalidated: entries.filter((e) => e.status === "DRAFT" || e.status === "UNVALIDATED")
        .length,
      validated: entries.filter((e) => e.status === "POSTED" || e.status === "VALIDATED")
        .length,
      pjCount: entries.filter((e) => e.journalType === "PJ").length,
      pbCount: entries.filter((e) => e.journalType === "PB").length,
      opCount: entries.filter((e) => e.journalType === "OP").length,
      juCount: entries.filter((e) => e.journalType === "JU").length,
      jkCount: entries.filter((e) => e.journalType === "JK").length,
    };

    return NextResponse.json({
      period: { startDate, endDate },
      summary,
      entries,
    });
  } catch (error) {
    console.error("GET /api/admin/journals error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar jurnal transaksi" },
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
    const parsed = manualJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data entri jurnal tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { branchId, date, referenceId, description, partnerId, partnerName, status, lines } =
      parsed.data;
    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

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

    let resolvedPartnerName = partnerName?.trim() || null;
    if (partnerId && !resolvedPartnerName) {
      const p = await prisma.partner.findUnique({
        where: { id: partnerId },
        select: { name: true },
      });
      resolvedPartnerName = p?.name ?? null;
    }

    // SoD (Maker-Checker): Staf Akuntansi can only create DRAFT manual journals
    const effectiveStatus: "DRAFT" | "POSTED" =
      session.role === "accounting_staff" ? "DRAFT" : status;

    const entry = await prisma.$transaction(async (tx) => {
      return createBalancedJournal(tx, {
        date: entryDate,
        branchId,
        referenceType: "CORRECTION",
        referenceId: referenceId?.trim() || null,
        journalType: "JU",
        status: effectiveStatus,
        isManual: true,
        partnerId: partnerId || null,
        partnerName: resolvedPartnerName,
        description: description.trim(),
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

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Membuat Jurnal Manual ${entry.entryNumber} (${effectiveStatus})`,
        severity: effectiveStatus === "POSTED" ? "warning" : "info",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          journalId: entry.id,
          entryNumber: entry.entryNumber,
          status: effectiveStatus,
          branchId,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Jurnal manual ${entry.entryNumber} berhasil disimpan (${effectiveStatus}).`,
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
    console.error("POST /api/admin/journals error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan entri jurnal manual" },
      { status: 500 }
    );
  }
}
