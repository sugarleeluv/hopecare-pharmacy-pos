import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const ACCOUNT_CATEGORIES = [
  "ASET",
  "KEWAJIBAN",
  "EKUITAS",
  "PENDAPATAN",
  "BEBAN",
] as const;

const createAccountSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[1-9]-\d{3,4}$/, "Format kode akun harus seperti X-XXX (contoh: 5-202)"),
  name: z.string().trim().min(3, "Nama akun minimal 3 karakter").max(120),
  category: z.enum(ACCOUNT_CATEGORIES),
  normalBalance: z.enum(["DEBIT", "CREDIT"]),
  isContra: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles(["accounting_staff", "super_admin"]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const q = searchParams.get("q")?.trim();
    const activeOnly = searchParams.get("activeOnly") === "true";

    const accounts = await prisma.account.findMany({
      where: {
        ...(category && category !== "ALL" ? { category } : {}),
        ...(activeOnly ? { isActive: true } : {}),
        ...(q
          ? {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        _count: {
          select: { journalLines: true },
        },
      },
      orderBy: { code: "asc" },
    });

    return NextResponse.json({
      accounts: accounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        category: a.category,
        normalBalance: a.normalBalance,
        isSystem: a.isSystem,
        isContra: a.isContra,
        isActive: a.isActive,
        createdBy: a.createdBy,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
        usageCount: a._count.journalLines,
      })),
    });
  } catch (error) {
    console.error("GET /api/accounting/accounts error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar Bagan Akun (COA)" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data akun COA tidak valid",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { code, name, category, normalBalance, isContra, isActive } = parsed.data;
    const duplicate = await prisma.account.findUnique({ where: { code } });
    if (duplicate) {
      return NextResponse.json(
        { error: `Kode akun ${code} sudah digunakan oleh "${duplicate.name}".` },
        { status: 409 }
      );
    }

    const created = await prisma.account.create({
      data: {
        code,
        name,
        category,
        normalBalance,
        isSystem: false,
        isContra,
        isActive,
        createdBy: session.name,
      },
    });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Menambahkan Akun COA ${created.code} · ${created.name}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          accountId: created.id,
          code: created.code,
          category: created.category,
          normalBalance: created.normalBalance,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Akun kustom ${created.code} · ${created.name} berhasil ditambahkan.`,
        account: { ...created, usageCount: 0 },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/accounting/accounts error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan akun COA baru" },
      { status: 500 }
    );
  }
}
