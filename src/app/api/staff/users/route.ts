import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRoles } from "@/lib/auth";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const STAFF_ROLES = [
  "pharmacist",
  "cashier_admin",
  "accounting_staff",
  "super_admin",
] as const;

const createStaffSchema = z.object({
  name: z.string().min(2, "Nama staff minimal 2 karakter"),
  email: z.string().email("Email perusahaan tidak valid"),
  phone: z.string().optional().nullable(),
  password: z.string().min(8, "Password staff minimal 8 karakter"),
  role: z.enum(STAFF_ROLES),
  branchId: z.string().optional().nullable(),
});

const updateStaffSchema = z.object({
  userId: z.string().min(1, "ID staf wajib diisi"),
  isActive: z.boolean().optional(),
  role: z.enum(STAFF_ROLES).optional(),
  branchId: z.string().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get("scope");
  if (scope === "branch_pharmacists") {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const requestedBranchId = request.nextUrl.searchParams.get("branchId");
    const effectiveBranchId =
      session.role === "cashier_admin"
        ? session.branchId
        : requestedBranchId && requestedBranchId !== "all"
        ? requestedBranchId
        : undefined;

    if (session.role === "cashier_admin" && !effectiveBranchId) {
      return NextResponse.json(
        { error: "Akun kasir belum terhubung dengan cabang." },
        { status: 403 }
      );
    }

    try {
      const pharmacists = await prisma.user.findMany({
        where: {
          role: "pharmacist",
          isActive: true,
          ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
        },
        select: {
          id: true,
          name: true,
          branchId: true,
        },
        orderBy: { name: "asc" },
      });
      return NextResponse.json({ pharmacists });
    } catch (error) {
      console.error("GET /api/staff/users?scope=branch_pharmacists error:", error);
      return NextResponse.json(
        { error: "Gagal memuat daftar apoteker cabang" },
        { status: 500 }
      );
    }
  }

  const { errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;

  try {
    const staff = await prisma.user.findMany({
      where: {
        role: { in: [...STAFF_ROLES] },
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
  const { session, errorResponse } = await requireRoles(["super_admin"]);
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

    void recordSecurityLogServer(
      {
        module: "Tim & Staf",
        action: `Menerbitkan akun staf baru: ${created.name}`,
        severity: "critical",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          targetUserId: created.id,
          email: created.email,
          role: created.role,
          branchId: created.branchId ?? "Pusat (Semua Cabang)",
        },
      },
      request
    );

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

export async function PATCH(request: NextRequest) {
  const { session, errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data perubahan staf tidak valid.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { userId, isActive, role, branchId } = parsed.data;
    if (isActive === undefined && role === undefined && branchId === undefined) {
      return NextResponse.json(
        { error: "Tidak ada perubahan yang dikirimkan." },
        { status: 400 }
      );
    }

    if (userId === session.userId) {
      if (isActive === false) {
        return NextResponse.json(
          { error: "Anda tidak dapat menonaktifkan akun Super Admin Anda sendiri." },
          { status: 400 }
        );
      }
      if (role && role !== "super_admin") {
        return NextResponse.json(
          { error: "Anda tidak dapat menurunkan role akun Super Admin Anda sendiri." },
          { status: 400 }
        );
      }
    }

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        branchId: true,
        isActive: true,
      },
    });

    if (!existing || !STAFF_ROLES.includes(existing.role as (typeof STAFF_ROLES)[number])) {
      return NextResponse.json(
        { error: "Akun staf tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextRole = role ?? existing.role;
    const isCentralRole =
      nextRole === "super_admin" || nextRole === "accounting_staff";
    const nextBranchId = isCentralRole
      ? null
      : branchId !== undefined
      ? branchId
      : existing.branchId;

    if (!isCentralRole && !nextBranchId) {
      return NextResponse.json(
        { error: "Apoteker dan Kasir wajib ditugaskan ke salah satu cabang." },
        { status: 400 }
      );
    }

    const nextIsActive = isActive !== undefined ? isActive : existing.isActive;
    const roleChanged = nextRole !== existing.role;
    const branchChanged = nextBranchId !== existing.branchId;
    const deactivated = existing.isActive && !nextIsActive;
    const shouldRevokeTokens = deactivated || roleChanged || branchChanged;

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        isActive: nextIsActive,
        role: nextRole,
        branchId: nextBranchId,
        ...(shouldRevokeTokens ? { tokenVersion: { increment: 1 } } : {}),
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

    void recordSecurityLogServer(
      {
        module: "Tim & Staf",
        action: deactivated
          ? `Menonaktifkan (offboarding) akun staf: ${existing.name}`
          : roleChanged
          ? `Mengubah role staf ${existing.name} (${existing.role} → ${nextRole})`
          : `Memperbarui akses staf: ${existing.name}`,
        severity: deactivated || roleChanged ? "critical" : "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          targetUserId: existing.id,
          before: {
            isActive: existing.isActive,
            role: existing.role,
            branchId: existing.branchId ?? "Pusat",
          },
          after: {
            isActive: updated.isActive,
            role: updated.role,
            branchId: updated.branchId ?? "Pusat",
          },
          tokenRevoked: shouldRevokeTokens,
        },
      },
      request
    );

    return NextResponse.json({
      message: deactivated
        ? `Akun ${updated.name} dinonaktifkan dan seluruh sesi aktifnya dicabut.`
        : `Perubahan akses staf ${updated.name} berhasil disimpan${shouldRevokeTokens ? " (sesi lama dicabut)" : ""}.`,
      user: updated,
    });
  } catch (error) {
    console.error("PATCH /api/staff/users error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data akun staf" },
      { status: 500 }
    );
  }
}
