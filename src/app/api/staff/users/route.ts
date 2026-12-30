import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRoles } from "@/lib/auth";

const createStaffSchema = z.object({
  name: z.string().min(2, "Nama staff minimal 2 karakter"),
  email: z.string().email("Email perusahaan tidak valid"),
  phone: z.string().optional().nullable(),
  password: z.string().min(8, "Password staff minimal 8 karakter"),
  role: z.enum(["pharmacist", "cashier_admin", "accounting_staff", "super_admin"]),
  branchId: z.string().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;

  try {
    const staff = await prisma.user.findMany({
      where: {
        role: { in: ["pharmacist", "cashier_admin", "accounting_staff", "super_admin"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        isActive: true,
        role: true,
        branchId: true,
        createdAt: true,
        branch: {
          select: {
            id: true,
            code: true,
            name: true,
            shortName: true,
            address: true,
            operationalHours: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ staff });
  } catch (error) {
    console.error("GET /api/staff/users error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar akun perusahaan" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data akun staff tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const isCentralRole =
      data.role === "super_admin" || data.role === "accounting_staff";
    if (!isCentralRole && !data.branchId) {
      return NextResponse.json(
        { error: "Apoteker dan Kasir wajib ditugaskan ke salah satu cabang." },
        { status: 400 }
      );
    }

    const emailNormalized = data.email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: emailNormalized } });
    if (exists) {
      return NextResponse.json(
        { error: "Email tersebut sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }

    const created = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email: emailNormalized,
        phone: data.phone?.trim() || null,
        passwordHash: hashPassword(data.password),
        role: data.role,
        branchId: isCentralRole ? null : data.branchId ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        isActive: true,
        role: true,
        branchId: true,
        createdAt: true,
        branch: {
          select: {
            id: true,
            code: true,
            name: true,
            shortName: true,
            address: true,
            operationalHours: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: `Akun perusahaan ${created.email} (${created.role}) berhasil diterbitkan.`,
        user: created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/staff/users error:", error);
    return NextResponse.json(
      { error: "Gagal menerbitkan akun staff baru" },
      { status: 500 }
    );
  }
}
