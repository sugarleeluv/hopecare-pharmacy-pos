import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireRoles } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const STAFF_ROLES = [
  "pharmacist",
  "cashier_admin",
  "accounting_staff",
  "super_admin",
];

const clientContextSchema = z
  .object({
    deviceType: z.string().trim().max(40),
    deviceModel: z.string().trim().max(120).nullable().optional(),
    os: z.string().trim().max(80),
    browser: z.string().trim().max(80),
    screenResolution: z.string().trim().max(40).nullable().optional(),
    timezone: z.string().trim().max(80).nullable().optional(),
    architecture: z.string().trim().max(40).nullable().optional(),
  })
  .optional();

const resetPasswordSchema = z.object({
  staffUserId: z.string().trim().min(1, "ID staf wajib diisi"),
  staffName: z.string().trim().min(1, "Nama staf wajib diisi").max(160),
  newPassword: z
    .string()
    .min(8, "Password baru minimal 8 karakter")
    .max(100, "Password maksimal 100 karakter"),
  clientContext: clientContextSchema,
});

export async function POST(request: NextRequest) {
  const { session, errorResponse } = await requireRoles(["super_admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message ?? "Data reset password tidak valid.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { staffUserId, staffName, newPassword, clientContext } = parsed.data;

    const target = await prisma.user.findUnique({
      where: { id: staffUserId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        authProvider: true,
      },
    });

    if (!target || !STAFF_ROLES.includes(target.role)) {
      return NextResponse.json(
        { error: "Akun staf tidak ditemukan." },
        { status: 404 }
      );
    }

    // 1. Update password hash & increment tokenVersion to revoke existing sessions
    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: hashPassword(newPassword),
        authProvider:
          target.authProvider === "google" ? "hybrid" : target.authProvider,
        tokenVersion: { increment: 1 },
      },
    });

    // 2. Sync with Supabase Auth Admin if a matching UUID exists (non-fatal)
    const supabaseAdmin = getSupabaseAdmin();
    if (supabaseAdmin && UUID_REGEX.test(staffUserId)) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(staffUserId, {
          password: newPassword,
        });
      } catch (err) {
        console.warn(
          "[reset-password] optional Supabase Auth sync skipped:",
          err instanceof Error ? err.message : "unknown"
        );
      }
    }

    // 3. Record audit log immediately (NEVER store password in metadata or action!)
    const resolvedName = target.name || staffName;
    await recordSecurityLogServer(
      {
        module: "Tim & Staf",
        action: `Mereset password akun staf: ${resolvedName}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          target_user_id: target.id,
          target_name: resolvedName,
        },
        clientContext: clientContext
          ? {
              deviceType: clientContext.deviceType,
              deviceModel: clientContext.deviceModel ?? null,
              os: clientContext.os,
              browser: clientContext.browser,
              screenResolution: clientContext.screenResolution ?? null,
              timezone: clientContext.timezone ?? null,
              architecture: clientContext.architecture ?? null,
            }
          : undefined,
      },
      request
    );

    return NextResponse.json({
      ok: true,
      message: `Password akun ${resolvedName} berhasil direset.`,
    });
  } catch (error) {
    console.error("POST /api/staff/reset-password error:", error);
    return NextResponse.json(
      { error: "Gagal mereset password akun staf." },
      { status: 500 }
    );
  }
}
