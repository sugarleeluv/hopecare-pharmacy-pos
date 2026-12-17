import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

const createMemberSchema = z.object({
  phone: z.string().min(6, "Nomor HP minimal 6 digit"),
  name: z.string().min(2, "Nama member minimal 2 karakter"),
});

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles(["cashier_admin", "super_admin"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    const members = await prisma.member.findMany({
      where: q
        ? {
            OR: [
              { phone: { contains: q, mode: "insensitive" } },
              { name: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        pointLedgers: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });

    return NextResponse.json({ members });
  } catch (error) {
    console.error("GET /api/admin/members error:", error);
    return NextResponse.json(
      { error: "Gagal mencari data member" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles(["cashier_admin", "super_admin"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data member tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const normalizedPhone = parsed.data.phone.trim();
    const existing = await prisma.member.findUnique({
      where: { phone: normalizedPhone },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Nomor HP ${normalizedPhone} sudah terdaftar atas nama ${existing.name}.`, member: existing },
        { status: 409 }
      );
    }

    const member = await prisma.member.create({
      data: {
        phone: normalizedPhone,
        name: parsed.data.name.trim(),
        points: 0,
      },
    });

    return NextResponse.json(
      { message: `Member ${member.name} berhasil didaftarkan.`, member },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/members error:", error);
    return NextResponse.json(
      { error: "Gagal mendaftarkan member baru" },
      { status: 500 }
    );
  }
}
