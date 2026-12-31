import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { UserRole, canAccessReports, isStaffRole } from "@/lib/session-token";
import { isReportRoute, sanitizeCallbackUrl } from "@/lib/callback-url";
import { getClientIp, isRateLimited } from "@/lib/rate-limit";
import {
  AUDIT_ACCEPT_CH_HEADER,
  recordSecurityLogServer,
} from "@/lib/security-log-server";

interface LoginUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  authProvider: string;
  passwordHash: string | null;
  isActive: boolean;
  tokenVersion: number;
  role: string;
  branchId: string | null;
  branch: { id: string; code: string; name: string; shortName: string } | null;
}

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (
    e.code === "P1001" ||
    e.code === "P1002" ||
    e.code === "P1008" ||
    e.code === "P1017" ||
    e.code === "P2024"
  ) {
    return true;
  }
  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("can't reach database") ||
    msg.includes("timed out fetching a new connection") ||
    msg.includes("closed the connection") ||
    msg.includes("econnreset") ||
    msg.includes("prepared statement")
  );
}

async function findLoginUser(
  emailNormalized: string
): Promise<LoginUserRecord | null> {
  const queryPrisma = () =>
    prisma.user.findUnique({
      where: { email: emailNormalized },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        passwordHash: true,
        isActive: true,
        tokenVersion: true,
        role: true,
        branchId: true,
        branch: { select: { id: true, code: true, name: true, shortName: true } },
      },
    });

  let lastPrismaError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await queryPrisma();
    } catch (err) {
      lastPrismaError = err;
      if (attempt === 1 && isTransientDbError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      break;
    }
  }

  console.warn(
    "[POST /api/auth/login] Prisma failed, attempting Supabase HTTPS fallback:",
    lastPrismaError instanceof Error ? lastPrismaError.message : lastPrismaError
  );

  const sb = getSupabaseAdmin();
  if (!sb) throw lastPrismaError;

  const { data: row, error: sbErr } = await sb
    .from("users")
    .select(
      "id, name, email, phone, avatar_url, auth_provider, password_hash, is_active, token_version, role, branch_id"
    )
    .ilike("email", emailNormalized)
    .maybeSingle<{
      id: string;
      name: string;
      email: string;
      phone: string | null;
      avatar_url: string | null;
      auth_provider: string;
      password_hash: string | null;
      is_active: boolean;
      token_version: number | null;
      role: string;
      branch_id: string | null;
    }>();

  if (sbErr) {
    console.error("[POST /api/auth/login] Supabase HTTPS fallback error:", sbErr.message);
    throw lastPrismaError;
  }

  if (!row) return null;

  let branch: LoginUserRecord["branch"] = null;
  if (row.branch_id) {
    const { data: bRow } = await sb
      .from("branches")
      .select("id, code, name, short_name")
      .eq("id", row.branch_id)
      .maybeSingle<{
        id: string;
        code: string;
        name: string;
        short_name: string;
      }>();
    if (bRow) {
      branch = {
        id: bRow.id,
        code: bRow.code,
        name: bRow.name,
        shortName: bRow.short_name,
      };
    }
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    avatarUrl: row.avatar_url,
    authProvider: row.auth_provider,
    passwordHash: row.password_hash,
    isActive: row.is_active,
    tokenVersion: row.token_version ?? 0,
    role: row.role,
    branchId: row.branch_id,
    branch,
  };
}

const AUDIT_HEADERS = { "Accept-CH": AUDIT_ACCEPT_CH_HEADER };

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

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
  portal: z.enum(["customer", "staff"]).optional(),
  callbackUrl: z.string().optional().nullable(),
  clientContext: clientContextSchema,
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
    const ip = getClientIp(request);
    if (
      isRateLimited(`login:${ip}:${emailNormalized}`, 10) ||
      isRateLimited(`login:${ip}`, 60)
    ) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Coba lagi dalam 1 menit." },
        { status: 429 }
      );
    }
    const user = await findLoginUser(emailNormalized);

    const clientContext = parsed.data.clientContext
      ? {
          deviceType: parsed.data.clientContext.deviceType,
          deviceModel: parsed.data.clientContext.deviceModel ?? null,
          os: parsed.data.clientContext.os,
          browser: parsed.data.clientContext.browser,
          screenResolution: parsed.data.clientContext.screenResolution ?? null,
          timezone: parsed.data.clientContext.timezone ?? null,
          architecture: parsed.data.clientContext.architecture ?? null,
        }
      : undefined;

    if (!user) {
      void recordSecurityLogServer(
        {
          module: "Auth",
          action: `Login Gagal (${emailNormalized})`,
          severity: "warning",
          actorName: emailNormalized,
          actorRole: parsed.data.portal === "staff" ? "Staf" : "Pelanggan",
          metadata: { reason: "Akun tidak ditemukan", portal: parsed.data.portal ?? "auto" },
          clientContext,
        },
        request
      );
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error:
            "Akun ini terhubung dengan Google dan belum memiliki kata sandi. Silakan klik Masuk dengan Google.",
        },
        { status: 401 }
      );
    }

    const pwdOk = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!pwdOk) {
      void recordSecurityLogServer(
        {
          module: "Auth",
          action: `Login Gagal (${user.email})`,
          severity: "warning",
          actorName: user.name,
          actorRole: user.role,
          userId: user.id,
          metadata: { reason: "Password salah", portal: parsed.data.portal ?? "auto" },
          clientContext,
        },
        request
      );
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      void recordSecurityLogServer(
        {
          module: "Auth",
          action: `Login Ditolak — Akun Nonaktif (${user.email})`,
          severity: "critical",
          actorName: user.name,
          actorRole: user.role,
          userId: user.id,
          metadata: { reason: "Akun dinonaktifkan" },
          clientContext,
        },
        request
      );
      return NextResponse.json(
        {
          error:
            "Akun Anda sedang dinonaktifkan atau diblokir. Hubungi layanan pelanggan HopeCare Apotek.",
        },
        { status: 403 }
      );
    }

    const role = user.role as UserRole;
    const requestedCallback = parsed.data.callbackUrl ?? null;
    const reportTargetRequested = isReportRoute(requestedCallback);

    // Enforce portal segregation (allow report-authorized staff when logging in with report callbackUrl)
    if (parsed.data.portal === "staff" && !isStaffRole(role)) {
      return NextResponse.json(
        {
          error:
            "Akun pelanggan tidak dapat masuk ke Portal Internal Staff. Gunakan halaman login pelanggan.",
        },
        { status: 403 }
      );
    }

    if (
      parsed.data.portal === "customer" &&
      isStaffRole(role) &&
      !(reportTargetRequested && canAccessReports(role))
    ) {
      return NextResponse.json(
        {
          error:
            "Akun internal perusahaan harap masuk melalui Portal Internal Staff (/staff/login).",
        },
        { status: 403 }
      );
    }

    let redirectTo = "/";
    if (reportTargetRequested) {
      redirectTo = canAccessReports(role)
        ? sanitizeCallbackUrl(requestedCallback, "/admin/reports", { role })
        : isStaffRole(role)
        ? "/admin"
        : "/";
    } else if (parsed.data.portal === "staff") {
      redirectTo = sanitizeCallbackUrl(requestedCallback, "/admin", { role });
    } else {
      redirectTo = sanitizeCallbackUrl(requestedCallback, "/", { role });
    }

    await setSessionCookie({
      userId: user.id,
      name: user.name,
      email: user.email,
      role,
      branchId: user.branchId,
      tokenVersion: user.tokenVersion,
    });

    if (isStaffRole(role)) {
      void recordSecurityLogServer(
        {
          module: "Auth",
          action: "Login Berhasil",
          severity: "info",
          actorName: user.name,
          actorRole: role,
          userId: user.id,
          metadata: {
            email: user.email,
            branch: user.branch?.shortName ?? "Semua Cabang (Pusat)",
            portal: parsed.data.portal ?? "staff",
          },
          clientContext,
        },
        request
      );
    }

    return NextResponse.json(
      {
        redirectTo,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          authProvider: user.authProvider,
          role,
          branchId: user.branchId,
          branch: user.branch,
        },
      },
      { headers: AUDIT_HEADERS }
    );
  } catch (error) {
    const errObj =
      error && typeof error === "object"
        ? (error as { name?: string; code?: string; message?: string })
        : {};
    const errName = errObj.name ?? "";
    const errCode = errObj.code ?? "";
    const errMessage = errObj.message ?? "";
    console.error("POST /api/auth/login error:", {
      name: errName || "Error",
      code: errCode || undefined,
      message: errMessage || String(error),
    });
    if (errMessage.includes("AUTH_SECRET")) {
      return NextResponse.json(
        {
          error:
            "Konfigurasi AUTH_SECRET di server produksi belum diatur (minimal 16 karakter).",
          code: "AUTH_SECRET_MISSING",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: "Gagal memproses autentikasi",
        code: errCode || errName || "AUTH_ERROR",
      },
      { status: 500 }
    );
  }
}
