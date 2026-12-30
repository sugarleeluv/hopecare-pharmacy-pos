import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { getSupabaseAdmin } from "./supabase-admin";
import {
  SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  SessionPayload,
  UserRole,
  isStaffRole,
  signSessionToken,
  verifySessionToken,
} from "./session-token";

const scryptAsync = promisify(scrypt);

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export async function verifyPassword(
  plain: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, keyHex] = parts;
  const derived = (await scryptAsync(plain, salt, 64)) as Buffer;
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

async function detectPortalFromReferer(): Promise<"staff" | "customer" | undefined> {
  try {
    const hdrs = await headers();
    const referer = hdrs.get("referer");
    if (!referer) return undefined;
    const pathname = new URL(referer).pathname;
    if (
      pathname.startsWith("/admin") ||
      pathname.startsWith("/staff") ||
      pathname.startsWith("/laporan") ||
      pathname.startsWith("/log-keamanan") ||
      pathname.startsWith("/owner")
    ) {
      return "staff";
    }
    return "customer";
  } catch {
    return undefined;
  }
}

export async function getSessionFromCookies(
  portal?: "customer" | "staff"
): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const effectivePortal = portal ?? (await detectPortalFromReferer());

  if (effectivePortal === "staff") {
    const staffToken = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
    const staffSession = await verifySessionToken(staffToken);
    if (staffSession && isStaffRole(staffSession.role)) return staffSession;

    // Backwards-compatibility fallback if staff token was stored in legacy cookie
    const legacyToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const legacySession = await verifySessionToken(legacyToken);
    if (legacySession && isStaffRole(legacySession.role)) return legacySession;
    return null;
  }

  if (effectivePortal === "customer") {
    const customerToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifySessionToken(customerToken);
    if (customerSession) return customerSession;
    return null;
  }

  const customerToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const customerSession = await verifySessionToken(customerToken);
  if (customerSession) return customerSession;

  const staffToken = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(staffToken);
}

const BRANCH_CACHE_TTL_MS = 60_000;
let branchCache: {
  expiresAt: number;
  byId: Map<string, { id: string; code: string; name: string; shortName: string }>;
} | null = null;

async function getBranchSummaryById(branchId: string | null) {
  if (!branchId) return null;
  const now = Date.now();
  if (!branchCache || branchCache.expiresAt < now) {
    const list = await prisma.branch.findMany({
      select: { id: true, code: true, name: true, shortName: true },
    });
    branchCache = {
      expiresAt: now + BRANCH_CACHE_TTL_MS,
      byId: new Map(list.map((b) => [b.id, b])),
    };
  }
  return branchCache.byId.get(branchId) ?? null;
}

function isTransientDbConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string; name?: string };
  if (e.code === "P1001" || e.code === "P1002" || e.code === "P1008" || e.code === "P1017") {
    return true;
  }
  const msg = e.message || "";
  return (
    msg.includes("Can't reach database server") ||
    msg.includes("Timed out fetching a new connection") ||
    msg.includes("Server has closed the connection") ||
    msg.includes("ECONNRESET")
  );
}

export async function getAuthenticatedUser(portal?: "customer" | "staff") {
  const session = await getSessionFromCookies(portal);
  if (!session) return null;

  const queryUser = () =>
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        authProvider: true,
        passwordHash: true,
        role: true,
        branchId: true,
        isActive: true,
        tokenVersion: true,
      },
    });

  let user: Awaited<ReturnType<typeof queryUser>> | null = null;
  try {
    user = await queryUser();
  } catch (err) {
    if (isTransientDbConnectionError(err)) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        user = await queryUser();
      } catch (retryErr) {
        console.warn(
          "[auth] Prisma retry failed in getAuthenticatedUser:",
          retryErr instanceof Error ? retryErr.message : retryErr
        );
      }
    } else {
      console.warn(
        "[auth] Prisma failed in getAuthenticatedUser, trying HTTPS fallback:",
        err instanceof Error ? err.message : err
      );
    }

    if (!user) {
      // Fallback 1: Verify live user & token_version via Supabase Admin HTTPS REST API
      const sb = getSupabaseAdmin();
      if (sb) {
        try {
          const { data: sbUser, error: sbErr } = await sb
            .from("users")
            .select(
              "id, name, email, phone, avatar_url, auth_provider, password_hash, role, branch_id, is_active, token_version"
            )
            .eq("id", session.userId)
            .maybeSingle<{
              id: string;
              name: string;
              email: string;
              phone: string | null;
              avatar_url: string | null;
              auth_provider: string;
              password_hash: string | null;
              role: string;
              branch_id: string | null;
              is_active: boolean;
              token_version: number | null;
            }>();

          if (!sbErr) {
            if (!sbUser || !sbUser.is_active) return null;
            if ((session.tokenVersion ?? 0) !== (sbUser.token_version ?? 0)) {
              return null;
            }
            const branch = await getBranchSummaryById(sbUser.branch_id).catch(
              () => null
            );
            return {
              id: sbUser.id,
              name: sbUser.name,
              email: sbUser.email,
              phone: sbUser.phone,
              avatarUrl: sbUser.avatar_url,
              authProvider: sbUser.auth_provider,
              hasPassword: Boolean(sbUser.password_hash),
              role: sbUser.role as UserRole,
              branchId: sbUser.branch_id,
              branch,
            };
          }
        } catch (fallbackErr) {
          console.warn(
            "[auth] Supabase HTTPS fallback failed in getAuthenticatedUser:",
            fallbackErr instanceof Error ? fallbackErr.message : fallbackErr
          );
        }
      }

      // Fallback 2: Cryptographically verified HMAC-SHA256 session payload
      const branch = await getBranchSummaryById(session.branchId).catch(() => null);
      return {
        id: session.userId,
        name: session.name,
        email: session.email,
        phone: null,
        avatarUrl: null,
        authProvider: "credentials",
        hasPassword: true,
        role: session.role as UserRole,
        branchId: session.branchId,
        branch,
      };
    }
  }

  if (!user || !user.isActive) return null;
  if ((session.tokenVersion ?? 0) !== user.tokenVersion) return null;
  const branch = await getBranchSummaryById(user.branchId).catch(() => null);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    authProvider: user.authProvider,
    hasPassword: Boolean(user.passwordHash),
    role: user.role as UserRole,
    branchId: user.branchId,
    branch,
  };
}

export async function setSessionCookie(payload: Omit<SessionPayload, "exp">) {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  const cookieName = isStaffRole(payload.role)
    ? STAFF_SESSION_COOKIE_NAME
    : SESSION_COOKIE_NAME;
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return token;
}

export async function clearSessionCookie(portal?: "customer" | "staff" | "all") {
  const cookieStore = await cookies();
  const effectivePortal = portal ?? (await detectPortalFromReferer()) ?? "all";

  if (effectivePortal === "staff" || effectivePortal === "all") {
    cookieStore.set(STAFF_SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  if (effectivePortal === "customer" || effectivePortal === "all") {
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}

export async function requireRoles(
  allowedRoles: UserRole[]
): Promise<
  | { session: SessionPayload; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const staffOnly = allowedRoles.every((r) => isStaffRole(r));
  const session = await getSessionFromCookies(staffOnly ? "staff" : undefined);
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      ),
    };
  }

  const queryDbUser = () =>
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        branchId: true,
        isActive: true,
        tokenVersion: true,
      },
    });

  let dbUser: Awaited<ReturnType<typeof queryDbUser>> | null = null;
  let prismaFailed = false;
  try {
    dbUser = await queryDbUser();
  } catch (err) {
    if (isTransientDbConnectionError(err)) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        dbUser = await queryDbUser();
      } catch (retryErr) {
        prismaFailed = true;
        console.error("[auth] requireRoles DB retry error:", retryErr);
      }
    } else {
      prismaFailed = true;
      console.error("[auth] requireRoles DB error:", err);
    }
  }

  if (prismaFailed) {
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data: sbUser, error: sbErr } = await sb
          .from("users")
          .select("id, name, email, role, branch_id, is_active, token_version")
          .eq("id", session.userId)
          .maybeSingle<{
            id: string;
            name: string;
            email: string;
            role: string;
            branch_id: string | null;
            is_active: boolean;
            token_version: number | null;
          }>();
        if (!sbErr) {
          prismaFailed = false;
          dbUser = sbUser
            ? {
                id: sbUser.id,
                name: sbUser.name,
                email: sbUser.email,
                role: sbUser.role,
                branchId: sbUser.branch_id,
                isActive: sbUser.is_active,
                tokenVersion: sbUser.token_version ?? 0,
              }
            : null;
        } else {
          console.error("[auth] requireRoles Supabase HTTPS fallback error:", sbErr.message);
        }
      } catch (fallbackErr) {
        console.error("[auth] requireRoles Supabase HTTPS fallback exception:", fallbackErr);
      }
    }
  }

  if (prismaFailed) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Gagal memverifikasi status keamanan sesi di server." },
        { status: 503 }
      ),
    };
  }

  if (!dbUser || !dbUser.isActive) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid atau akun telah dinonaktifkan. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }

  if ((session.tokenVersion ?? 0) !== dbUser.tokenVersion) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Sesi telah dicabut karena perubahan keamanan akun. Silakan login ulang." },
        { status: 401 }
      ),
    };
  }

  const liveRole = dbUser.role as UserRole;
  if (!allowedRoles.includes(liveRole)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        {
          error: `Akses ditolak (Segregation of Duties). Role '${liveRole}' tidak memiliki wewenang untuk aksi ini.`,
        },
        { status: 403 }
      ),
    };
  }

  const liveSession: SessionPayload = {
    ...session,
    name: dbUser.name,
    email: dbUser.email,
    role: liveRole,
    branchId: dbUser.branchId,
    tokenVersion: dbUser.tokenVersion,
  };

  return { session: liveSession, errorResponse: null };
}

export function assertBranchAccess(
  session: SessionPayload,
  targetBranchId: string
): NextResponse | null {
  if (session.role === "super_admin" || session.role === "accounting_staff") return null;
  if (!session.branchId || session.branchId !== targetBranchId) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak: Anda hanya berwenang mengelola data pada cabang penugasan Anda sendiri.",
      },
      { status: 403 }
    );
  }
  return null;
}
