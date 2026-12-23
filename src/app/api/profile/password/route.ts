import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getSessionFromCookies,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";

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
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 }
      );
    }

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

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(parsed.data.newPassword),
        authProvider: nextAuthProvider,
      },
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
