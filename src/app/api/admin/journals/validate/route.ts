import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { resolveReportBranchScope } from "@/lib/reports";

const validateSchema = z.object({
  mode: z.enum(["single", "by_date", "bulk"]),
  entryId: z.string().optional(),
  entryIds: z.array(z.string()).optional(),
  date: z.string().optional(), // YYYY-MM-DD
  branchId: z.string().optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter validasi jurnal tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, entryId, entryIds, date, branchId: reqBranchId, startDate, endDate } =
      parsed.data;

    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      reqBranchId
    );
    if (branchErr) return branchErr;

    const now = new Date();
    const where: Record<string, unknown> = { status: "UNVALIDATED" };
    if (branchId) where.branchId = branchId;

    if (mode === "single") {
      if (!entryId) {
        return NextResponse.json({ error: "entryId wajib diisi." }, { status: 400 });
      }
      where.id = entryId;
    } else if (mode === "by_date") {
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json(
          { error: "Format tanggal validasi harus YYYY-MM-DD." },
          { status: 400 }
        );
      }
      where.date = {
        gte: new Date(`${date}T00:00:00.000+07:00`),
        lte: new Date(`${date}T23:59:59.999+07:00`),
      };
    } else if (mode === "bulk") {
      if (entryIds && entryIds.length > 0) {
        where.id = { in: entryIds };
      } else if (startDate && endDate) {
        where.date = {
          gte: new Date(`${startDate}T00:00:00.000+07:00`),
          lte: new Date(`${endDate}T23:59:59.999+07:00`),
        };
      }
    }

    const result = await prisma.journalEntry.updateMany({
      where,
      data: {
        status: "VALIDATED",
        validatedAt: now,
        validatedBy: session.name,
      },
    });

    return NextResponse.json({
      message:
        result.count > 0
          ? `${result.count} jurnal berhasil divalidasi (VALIDATED).`
          : "Tidak ada jurnal berstatus UNVALIDATED yang cocok.",
      validatedCount: result.count,
    });
  } catch (error) {
    console.error("POST /api/admin/journals/validate error:", error);
    return NextResponse.json(
      { error: "Gagal memvalidasi jurnal transaksi" },
      { status: 500 }
    );
  }
}
