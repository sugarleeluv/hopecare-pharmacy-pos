import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";

const updateBranchSchema = z.object({
  isCurrentlyOpen: z.boolean().optional(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  toggleOpen: z.boolean().optional(),
  address: z.string().min(5).max(400).optional(),
  city: z.string().min(2).max(120).optional(),
  phone: z.string().min(5).max(40).optional(),
  whatsapp: z.string().min(5).max(40).optional(),
  operationalHours: z.string().min(3).max(60).optional(),
  mapsUrl: z.string().url("URL Google Maps tidak valid").optional().or(z.literal("")),
  mapsEmbedUrl: z.string().url("URL embed peta tidak valid").optional().nullable().or(z.literal("")),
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

    const isEditingProfileFields =
      parsed.data.address !== undefined ||
      parsed.data.city !== undefined ||
      parsed.data.phone !== undefined ||
      parsed.data.whatsapp !== undefined ||
      parsed.data.operationalHours !== undefined ||
      parsed.data.mapsUrl !== undefined ||
      parsed.data.mapsEmbedUrl !== undefined;

    if (isEditingProfileFields && session.role !== "super_admin") {
      return NextResponse.json(
        { error: "Hanya Super Admin / Owner yang berwenang mengubah detail lokasi cabang." },
        { status: 403 }
      );
    }

    const existing = await prisma.branch.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const nextOpen = parsed.data.toggleOpen
      ? !existing.isCurrentlyOpen
      : parsed.data.isCurrentlyOpen ?? existing.isCurrentlyOpen;

    const nextOpenTime = parsed.data.openTime ?? existing.openTime;
    const nextCloseTime = parsed.data.closeTime ?? existing.closeTime;
    const nextOperationalHours =
      parsed.data.operationalHours ??
      (parsed.data.openTime || parsed.data.closeTime
        ? `${nextOpenTime} - ${nextCloseTime} WIB`
        : existing.operationalHours);

    const updated = await prisma.branch.update({
      where: { id },
      data: {
        isCurrentlyOpen: nextOpen,
        openTime: nextOpenTime,
        closeTime: nextCloseTime,
        operationalHours: nextOperationalHours,
        address: parsed.data.address ?? existing.address,
        city: parsed.data.city ?? existing.city,
        phone: parsed.data.phone ?? existing.phone,
        whatsapp: parsed.data.whatsapp ?? existing.whatsapp,
        mapsUrl: parsed.data.mapsUrl !== undefined ? parsed.data.mapsUrl : existing.mapsUrl,
        mapsEmbedUrl:
          parsed.data.mapsEmbedUrl !== undefined
            ? parsed.data.mapsEmbedUrl || null
            : existing.mapsEmbedUrl,
      },
    });

    revalidateTag("branches");
    return NextResponse.json({ branch: updated });
  } catch (error) {
    console.error("PATCH /api/branches/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status cabang" },
      { status: 500 }
    );
  }
}
