import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { UserRole, isStaffRole } from "@/lib/session-token";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
  portal: z.enum(["customer", "staff"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi dengan benar." },
        { status: 400 }
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: emailNormalized },
      include: {
        branch: { select: { id: true, code: true, name: true, shortName: true } },
      },
    });

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    const role = user.role as UserRole;

    // Enforce portal segregation
    if (parsed.data.portal === "staff" && !isStaffRole(role)) {
      return NextResponse.json(
        {
          error:
            "Akun pelanggan tidak dapat masuk ke Portal Internal Staff. Gunakan halaman login pelanggan.",
        },
        { status: 403 }
      );
    }

    if (parsed.data.portal === "customer" && isStaffRole(role)) {
      return NextResponse.json(
        {
          error:
            "Akun internal perusahaan harap masuk melalui Portal Internal Staff (/staff/login).",
        },
        { status: 403 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      name: user.name,
      email: user.email,
      role,
      branchId: user.branchId,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role,
        branchId: user.branchId,
        branch: user.branch,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Gagal memproses autentikasi" },
      { status: 500 }
    );
  }
}
