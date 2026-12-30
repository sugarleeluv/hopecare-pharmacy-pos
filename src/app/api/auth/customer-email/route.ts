import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { isStaffRole } from "@/lib/session-token";

const emailAuthSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
});

function deriveNameFromEmail(email: string): string {
  const localPart = email.split("@")[0] ?? "";
  const cleaned = localPart
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .trim();

  if (!cleaned) return "Pelanggan HopeCare";

  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = emailAuthSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    const emailNormalized = parsed.data.email.toLowerCase();

    let user = await prisma.user.findUnique({
      where: { email: emailNormalized },
      include: {
        branch: { select: { id: true, code: true, name: true, shortName: true } },
      },
    });

    let isNewAccount = false;

    if (user) {
      if (!user.isActive) {
        return NextResponse.json(
          {
            error:
              "Akun Anda sedang dinonaktifkan atau diblokir. Hubungi layanan pelanggan HopeCare Apotek.",
          },
          { status: 403 }
        );
      }

      if (isStaffRole(user.role)) {
        return NextResponse.json(
          {
            error:
              "Email ini terdaftar sebagai akun internal perusahaan. Harap masuk melalui Portal Internal Staff.",
          },
          { status: 403 }
        );
      }
    } else {
      isNewAccount = true;
      user = await prisma.user.create({
        data: {
          name: deriveNameFromEmail(emailNormalized),
          email: emailNormalized,
          passwordHash: null,
          authProvider: "email",
          isActive: true,
          role: "customer",
          branchId: null,
        },
        include: {
          branch: { select: { id: true, code: true, name: true, shortName: true } },
        },
      });
    }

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
        isNewAccount,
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
      { status: isNewAccount ? 201 : 200 }
    );
  } catch (error) {
    console.error("POST /api/auth/customer-email error:", error);
    return NextResponse.json(
      { error: "Gagal memproses autentikasi email." },
      { status: 500 }
    );
  }
}
