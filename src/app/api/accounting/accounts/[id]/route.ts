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

const updateAccountSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[1-9]-\d{3,4}$/, "Format kode akun harus seperti X-XXX (contoh: 5-202)")
    .optional(),
  name: z.string().trim().min(3, "Nama akun minimal 3 karakter").max(120).optional(),
  category: z.enum(ACCOUNT_CATEGORIES).optional(),
  normalBalance: z.enum(["DEBIT", "CREDIT"]).optional(),
  isContra: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const existing = await prisma.account.findUnique({
      where: { id },
      include: { _count: { select: { journalLines: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Akun COA tidak ditemukan" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data pembaruan akun tidak valid",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (existing.isSystem) {
      if (data.isActive === false) {
        return NextResponse.json(
          { error: "Akun sistem inti HopeCare tidak boleh dinonaktifkan." },
          { status: 400 }
        );
      }
      if (
        (data.code !== undefined && data.code !== existing.code) ||
        (data.category !== undefined && data.category !== existing.category) ||
        (data.normalBalance !== undefined && data.normalBalance !== existing.normalBalance) ||
        (data.isContra !== undefined && data.isContra !== existing.isContra)
      ) {
        return NextResponse.json(
          {
            error:
              "Kode, kategori, saldo normal, dan status kontra akun sistem terkunci. Hanya nama akun yang dapat diperbarui.",
          },
          { status: 400 }
        );
      }

      const updated = await prisma.account.update({
        where: { id: existing.id },
        data: {
          name: data.name ?? existing.name,
        },
      });
      void recordSecurityLogServer(
        {
          module: "Keuangan",
          action: `Memperbarui Nama Akun Sistem COA ${updated.code} · ${updated.name}`,
          severity: "warning",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: { accountId: updated.id, code: updated.code },
        },
        request
      );
      return NextResponse.json({
        message: `Nama akun sistem ${updated.code} berhasil diperbarui.`,
        account: { ...updated, usageCount: existing._count.journalLines },
      });
    }

    if (data.code && data.code !== existing.code) {
      const dup = await prisma.account.findUnique({ where: { code: data.code } });
      if (dup) {
        return NextResponse.json(
          { error: `Kode akun ${data.code} sudah digunakan oleh "${dup.name}".` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.account.update({
      where: { id: existing.id },
      data: {
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.normalBalance !== undefined ? { normalBalance: data.normalBalance } : {}),
        ...(data.isContra !== undefined ? { isContra: data.isContra } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Memperbarui Akun COA ${updated.code} · ${updated.name}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          accountId: updated.id,
          code: updated.code,
          isActive: updated.isActive,
        },
      },
      request
    );

    return NextResponse.json({
      message: `Akun ${updated.code} · ${updated.name} berhasil diperbarui.`,
      account: { ...updated, usageCount: existing._count.journalLines },
    });
  } catch (error) {
    console.error("PATCH /api/accounting/accounts/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui akun COA" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const existing = await prisma.account.findUnique({
      where: { id },
      include: { _count: { select: { journalLines: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Akun COA tidak ditemukan" }, { status: 404 });
    }

    if (existing.isSystem) {
      return NextResponse.json(
        { error: "Akun sistem inti HopeCare (isSystem) tidak dapat dihapus." },
        { status: 400 }
      );
    }

    if (existing._count.journalLines > 0) {
      return NextResponse.json(
        {
          error: `Akun ${existing.code} sudah digunakan pada ${existing._count.journalLines} baris jurnal dan tidak boleh dihapus permanen. Silakan nonaktifkan akun agar riwayat buku besar tetap utuh.`,
        },
        { status: 400 }
      );
    }

    await prisma.account.delete({ where: { id: existing.id } });

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Menghapus Akun COA ${existing.code} · ${existing.name}`,
        severity: "critical",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: { accountId: existing.id, code: existing.code },
      },
      request
    );

    return NextResponse.json({
      message: `Akun kustom ${existing.code} · ${existing.name} berhasil dihapus.`,
    });
  } catch (error) {
    console.error("DELETE /api/accounting/accounts/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus akun COA" },
      { status: 500 }
    );
  }
}
