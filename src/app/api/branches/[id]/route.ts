import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

const updateBranchSchema = z.object({
  isCurrentlyOpen: z.boolean().optional(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  toggleOpen: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles([
      "super_admin",
      "cashier_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const branchErr = assertBranchAccess(session, id);
    if (branchErr) return branchErr;

    const body = await request.json();
    const parsed = updateBranchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload update cabang tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.branch.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const nextOpen = parsed.data.toggleOpen
      ? !existing.isCurrentlyOpen
      : parsed.data.isCurrentlyOpen ?? existing.isCurrentlyOpen;

    const updated = await prisma.branch.update({
      where: { id },
      data: {
        isCurrentlyOpen: nextOpen,
        openTime: parsed.data.openTime ?? existing.openTime,
        closeTime: parsed.data.closeTime ?? existing.closeTime,
      },
    });

    return NextResponse.json({ branch: updated });
  } catch (error) {
    console.error("PATCH /api/branches/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status cabang" },
      { status: 500 }
    );
  }
}
