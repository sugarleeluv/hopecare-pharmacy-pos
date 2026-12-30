import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().email("Format email tidak valid"),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || val.length >= 8, {
      message: "Nomor WhatsApp minimal 8 digit",
    }),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data registrasi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: emailNormalized } });
    if (existing) {
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan masuk menggunakan akun Anda." },
        { status: 409 }
      );
    }

    // Hardcoded customer role — staff accounts can ONLY be provisioned by super_admin
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: emailNormalized,
        phone: parsed.data.phone ? parsed.data.phone : null,
        passwordHash: hashPassword(parsed.data.password),
        authProvider: "credentials",
        isActive: true,
        role: "customer",
        branchId: null,
      },
    });

    await setSessionCookie({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: "customer",
      branchId: null,
      tokenVersion: user.tokenVersion,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          authProvider: user.authProvider,
          role: "customer",
          branchId: null,
          branch: null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Gagal mendaftarkan akun pelanggan" },
      { status: 500 }
    );
  }
}
