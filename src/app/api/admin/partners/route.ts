import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

const createPartnerSchema = z.object({
  code: z.string().optional().nullable(),
  name: z.string().min(2, "Nama rekanan minimal 2 karakter"),
  type: z.enum(["SUPPLIER", "CUSTOMER"]),
  category: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  contactPerson: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  bankAccount: z.string().optional().nullable(),
  defaultDueDays: z.number().int().min(0).max(180).default(30),
});

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") || "ALL").toUpperCase();
    const search = (searchParams.get("q") || "").trim();

    const where: Record<string, unknown> = {};
    if (type === "SUPPLIER" || type === "CUSTOMER") {
      where.type = type;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { contactPerson: { contains: search, mode: "insensitive" } },
      ];
    }

    const partners = await prisma.partner.findMany({
      where,
      orderBy: [{ type: "asc" }, { name: "asc" }],
      take: 200,
    });

    return NextResponse.json({ partners });
  } catch (error) {
    console.error("GET /api/admin/partners error:", error);
    return NextResponse.json({ error: "Gagal memuat Master Rekanan" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createPartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data rekanan tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (session.role === "cashier_admin" && data.type !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Kasir hanya dapat menambahkan data Pelanggan (CUSTOMER)." },
        { status: 403 }
      );
    }

    const created = await prisma.partner.create({
      data: {
        code: data.code?.trim() || null,
        name: data.name.trim(),
        type: data.type,
        category: data.category?.trim() || (data.type === "SUPPLIER" ? "PBF" : "Umum"),
        phone: data.phone?.trim() || null,
        contactPerson: data.contactPerson?.trim() || null,
        address: data.address?.trim() || null,
        bankAccount: data.bankAccount?.trim() || null,
        defaultDueDays: data.type === "SUPPLIER" ? data.defaultDueDays : 0,
        isActive: true,
      },
    });

    return NextResponse.json(
      { message: `Rekanan "${created.name}" berhasil ditambahkan.`, partner: created },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/partners error:", error);
    return NextResponse.json({ error: "Gagal menambahkan Master Rekanan" }, { status: 500 });
  }
}
