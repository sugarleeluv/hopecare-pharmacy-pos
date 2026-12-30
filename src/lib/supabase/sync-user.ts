import { randomUUID } from "node:crypto";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/session-token";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export type SyncSupabaseUserResult =
  | {
      ok: true;
      user: {
        id: string;
        name: string;
        email: string;
        tokenVersion: number;
      };
    }
  | {
      ok: false;
      errorCode:
        | "oauth_unverified_email"
        | "account_disabled"
        | "staff_portal_required"
        | "oauth_failed";
    };

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  avatarUrl: true,
  authProvider: true,
  googleId: true,
  isActive: true,
  role: true,
  tokenVersion: true,
} as const;

type SelectedPrismaUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  authProvider: string;
  googleId: string | null;
  isActive: boolean;
  role: string;
  tokenVersion: number;
};

type SupabaseUserRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string | null;
  avatar_url: string | null;
  auth_provider: string;
  google_id: string | null;
  is_active: boolean;
  role: string;
  token_version: number | null;
};

function extractGoogleSub(supabaseUser: SupabaseUser): string {
  const googleIdentity = supabaseUser.identities?.find(
    (identity) => identity.provider === "google"
  );
  const identitySub = googleIdentity?.identity_data?.sub;
  if (typeof identitySub === "string" && identitySub.trim()) {
    return identitySub.trim();
  }
  const metaSub = supabaseUser.user_metadata?.sub;
  if (typeof metaSub === "string" && metaSub.trim()) {
    return metaSub.trim();
  }
  return supabaseUser.id;
}

function extractDisplayName(supabaseUser: SupabaseUser, email: string): string {
  const meta = supabaseUser.user_metadata ?? {};
  const candidate =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    email.split("@")[0] ||
    "Pelanggan HopeCare";
  return candidate;
}

function extractAvatarUrl(supabaseUser: SupabaseUser): string | null {
  const meta = supabaseUser.user_metadata ?? {};
  if (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) {
    return meta.avatar_url.trim();
  }
  if (typeof meta.picture === "string" && meta.picture.trim()) {
    return meta.picture.trim();
  }
  return null;
}

function isEmailVerified(supabaseUser: SupabaseUser): boolean {
  if (supabaseUser.email_confirmed_at) return true;
  if (supabaseUser.user_metadata?.email_verified === true) return true;
  const googleIdentity = supabaseUser.identities?.find(
    (identity) => identity.provider === "google"
  );
  if (googleIdentity?.identity_data?.email_verified === true) return true;
  return false;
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

async function findPrismaUser(
  rawEmail: string,
  googleSub: string,
  supabaseUserId: string
): Promise<SelectedPrismaUser | null> {
  let user = await prisma.user.findUnique({
    where: { googleId: googleSub },
    select: USER_SELECT,
  });

  if (!user && googleSub !== supabaseUserId) {
    user = await prisma.user.findUnique({
      where: { googleId: supabaseUserId },
      select: USER_SELECT,
    });
  }

  if (!user) {
    user = await prisma.user.findFirst({
      where: { email: { equals: rawEmail, mode: "insensitive" } },
      select: USER_SELECT,
    });
  }

  return user;
}

async function syncViaPrisma(
  rawEmail: string,
  googleSub: string,
  supabaseUserId: string,
  displayName: string,
  avatarUrl: string | null
): Promise<SyncSupabaseUserResult> {
  let user = await findPrismaUser(rawEmail, googleSub, supabaseUserId);

  if (user) {
    if (!user.isActive) {
      return { ok: false, errorCode: "account_disabled" };
    }
    if (isStaffRole(user.role)) {
      return { ok: false, errorCode: "staff_portal_required" };
    }

    const nextProvider = user.passwordHash ? "hybrid" : "google";
    const nextGoogleId = user.googleId ?? googleSub;
    const nextName = user.name?.trim() ? user.name : displayName;

    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: nextGoogleId,
        avatarUrl: avatarUrl ?? user.avatarUrl,
        authProvider: nextProvider,
        name: nextName,
      },
      select: USER_SELECT,
    });
  } else {
    try {
      user = await prisma.user.create({
        data: {
          name: displayName,
          email: rawEmail,
          passwordHash: null,
          avatarUrl,
          authProvider: "google",
          googleId: googleSub,
          isActive: true,
          role: "customer",
          branchId: null,
        },
        select: USER_SELECT,
      });
    } catch (createErr) {
      // Idempotent handling if two concurrent callbacks hit unique constraint on email/googleId
      if (
        createErr instanceof Prisma.PrismaClientKnownRequestError &&
        createErr.code === "P2002"
      ) {
        const refetched = await findPrismaUser(rawEmail, googleSub, supabaseUserId);
        if (!refetched) throw createErr;
        if (!refetched.isActive) {
          return { ok: false, errorCode: "account_disabled" };
        }
        if (isStaffRole(refetched.role)) {
          return { ok: false, errorCode: "staff_portal_required" };
        }
        user = refetched;
      } else {
        throw createErr;
      }
    }
  }

  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      tokenVersion: user.tokenVersion,
    },
  };
}

const SUPABASE_USER_COLS =
  "id, name, email, password_hash, avatar_url, auth_provider, google_id, is_active, role, token_version";

async function syncViaSupabaseAdmin(
  rawEmail: string,
  googleSub: string,
  supabaseUserId: string,
  displayName: string,
  avatarUrl: string | null
): Promise<SyncSupabaseUserResult | null> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) return null;

  let existing: SupabaseUserRow | null = null;

  const bySub = await supabaseAdmin
    .from("users")
    .select(SUPABASE_USER_COLS)
    .eq("google_id", googleSub)
    .maybeSingle<SupabaseUserRow>();
  if (bySub.error) throw bySub.error;
  existing = bySub.data;

  if (!existing && googleSub !== supabaseUserId) {
    const byUid = await supabaseAdmin
      .from("users")
      .select(SUPABASE_USER_COLS)
      .eq("google_id", supabaseUserId)
      .maybeSingle<SupabaseUserRow>();
    if (byUid.error) throw byUid.error;
    existing = byUid.data;
  }

  if (!existing) {
    const byEmail = await supabaseAdmin
      .from("users")
      .select(SUPABASE_USER_COLS)
      .ilike("email", rawEmail)
      .maybeSingle<SupabaseUserRow>();
    if (byEmail.error) throw byEmail.error;
    existing = byEmail.data;
  }

  if (existing) {
    if (!existing.is_active) {
      return { ok: false, errorCode: "account_disabled" };
    }
    if (isStaffRole(existing.role)) {
      return { ok: false, errorCode: "staff_portal_required" };
    }

    const nextProvider = existing.password_hash ? "hybrid" : "google";
    const nextGoogleId = existing.google_id ?? googleSub;
    const nextName = existing.name?.trim() ? existing.name : displayName;

    const updated = await supabaseAdmin
      .from("users")
      .update({
        google_id: nextGoogleId,
        avatar_url: avatarUrl ?? existing.avatar_url,
        auth_provider: nextProvider,
        name: nextName,
      })
      .eq("id", existing.id)
      .select(SUPABASE_USER_COLS)
      .single<SupabaseUserRow>();
    if (updated.error || !updated.data) {
      throw updated.error ?? new Error("Supabase fallback user update failed");
    }

    return {
      ok: true,
      user: {
        id: updated.data.id,
        name: updated.data.name,
        email: updated.data.email,
        tokenVersion: updated.data.token_version ?? 0,
      },
    };
  }

  const newId = `usr_${randomUUID().replace(/-/g, "").slice(0, 21)}`;
  const inserted = await supabaseAdmin
    .from("users")
    .insert({
      id: newId,
      name: displayName,
      email: rawEmail,
      password_hash: null,
      avatar_url: avatarUrl,
      auth_provider: "google",
      google_id: googleSub,
      is_active: true,
      role: "customer",
      branch_id: null,
      token_version: 0,
    })
    .select(SUPABASE_USER_COLS)
    .single<SupabaseUserRow>();

  if (inserted.error) {
    if (inserted.error.code === "23505") {
      const refetched = await supabaseAdmin
        .from("users")
        .select(SUPABASE_USER_COLS)
        .ilike("email", rawEmail)
        .maybeSingle<SupabaseUserRow>();
      if (refetched.data) {
        if (!refetched.data.is_active) {
          return { ok: false, errorCode: "account_disabled" };
        }
        if (isStaffRole(refetched.data.role)) {
          return { ok: false, errorCode: "staff_portal_required" };
        }
        return {
          ok: true,
          user: {
            id: refetched.data.id,
            name: refetched.data.name,
            email: refetched.data.email,
            tokenVersion: refetched.data.token_version ?? 0,
          },
        };
      }
    }
    throw inserted.error;
  }

  return {
    ok: true,
    user: {
      id: inserted.data.id,
      name: inserted.data.name,
      email: inserted.data.email,
      tokenVersion: inserted.data.token_version ?? 0,
    },
  };
}

/**
 * Links or creates a Hopecare customer record in Postgres for a verified Supabase Auth user.
 * Includes transient PgBouncer retry and HTTPS Supabase Admin fallback for serverless reliability.
 * Strictly enforces Segregation of Duties: staff accounts cannot log in via customer OAuth.
 */
export async function syncSupabaseUserToPrisma(
  supabaseUser: SupabaseUser
): Promise<SyncSupabaseUserResult> {
  const rawEmail = supabaseUser.email?.trim().toLowerCase();
  if (!rawEmail || !isEmailVerified(supabaseUser)) {
    return { ok: false, errorCode: "oauth_unverified_email" };
  }

  const googleSub = extractGoogleSub(supabaseUser);
  const displayName = extractDisplayName(supabaseUser, rawEmail);
  const avatarUrl = extractAvatarUrl(supabaseUser);

  let lastPrismaError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await syncViaPrisma(
        rawEmail,
        googleSub,
        supabaseUser.id,
        displayName,
        avatarUrl
      );
    } catch (err) {
      lastPrismaError = err;
      if (attempt === 1 && isTransientDbError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }
      break;
    }
  }

  console.warn(
    "[syncSupabaseUserToPrisma] Prisma failed, attempting Supabase HTTPS fallback:",
    lastPrismaError instanceof Error ? lastPrismaError.message : lastPrismaError
  );

  try {
    const fallbackResult = await syncViaSupabaseAdmin(
      rawEmail,
      googleSub,
      supabaseUser.id,
      displayName,
      avatarUrl
    );
    if (fallbackResult) return fallbackResult;
  } catch (fallbackErr) {
    console.error(
      "[syncSupabaseUserToPrisma] Supabase HTTPS fallback failed:",
      fallbackErr instanceof Error ? fallbackErr.message : fallbackErr
    );
  }

  throw lastPrismaError;
}
