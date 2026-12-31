import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  requireRoles,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import type { UserRole } from "@/lib/session-token";

const passwordSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(6, "Kata sandi baru minimal 6 karakter")
      .max(100, "Kata sandi maksimal 100 karakter"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok",
    path: ["confirmPassword"],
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
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Data kata sandi tidak valid.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        isActive: true,
        passwordHash: true,
        authProvider: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan atau sedang dinonaktifkan." },
        { status: 403 }
      );
    }

    // If user already has a password, require & verify currentPassword
    if (user.passwordHash) {
      if (
        !parsed.data.currentPassword ||
        !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))
      ) {
        return NextResponse.json(
          { error: "Kata sandi saat ini tidak sesuai." },
          { status: 400 }
        );
      }
    }

    const nextAuthProvider =
      user.authProvider === "google" ? "hybrid" : user.authProvider;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(parsed.data.newPassword),
        authProvider: nextAuthProvider,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        branchId: true,
        tokenVersion: true,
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
      message: user.passwordHash
        ? "Kata sandi berhasil diperbarui."
        : "Kata sandi berhasil dibuat. Anda kini dapat masuk menggunakan email & kata sandi maupun Google.",
      hasPassword: true,
    });
  } catch (error) {
    console.error("PATCH /api/profile/password error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui kata sandi." },
      { status: 500 }
    );
  }
}
