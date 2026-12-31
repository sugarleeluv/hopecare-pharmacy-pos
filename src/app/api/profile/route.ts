import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles, setSessionCookie } from "@/lib/auth";
import { UserRole } from "@/lib/session-token";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama lengkap maksimal 100 karakter"),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || val.replace(/\D/g, "").length >= 8, {
      message: "Nomor HP / WhatsApp minimal 8 digit",
    }),
});

export async function PATCH(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "customer",
      "pharmacist",
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Data biodata tidak valid.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isActive: true },
    });

    if (!existing || !existing.isActive) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan atau sedang dinonaktifkan." },
        { status: 403 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone ? parsed.data.phone : null,
      },
      include: {
        branch: {
          select: { id: true, code: true, name: true, shortName: true },
        },
      },
    });

    await setSessionCookie({
      userId: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role as UserRole,
      branchId: updated.branchId,
      tokenVersion: updated.tokenVersion,
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        avatarUrl: updated.avatarUrl,
        authProvider: updated.authProvider,
        hasPassword: Boolean(updated.passwordHash),
        role: updated.role as UserRole,
        branchId: updated.branchId,
        branch: updated.branch,
      },
    });
  } catch (error) {
    console.error("PATCH /api/profile error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan perubahan biodata." },
      { status: 500 }
    );
  }
}
