import type { User as SupabaseUser } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { isStaffRole } from "@/lib/session-token";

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

/**
 * Links or creates a Hopecare customer record in Prisma for a verified Supabase Auth user.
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

  // Match by Google sub first, then Supabase user ID, then verified email
  let user = await prisma.user.findUnique({
    where: { googleId: googleSub },
  });

  if (!user && googleSub !== supabaseUser.id) {
    user = await prisma.user.findUnique({
      where: { googleId: supabaseUser.id },
    });
  }

  if (!user) {
    user = await prisma.user.findUnique({
      where: { email: rawEmail },
    });
  }

  if (user) {
    if (!user.isActive) {
      return { ok: false, errorCode: "account_disabled" };
    }

    if (isStaffRole(user.role)) {
      return { ok: false, errorCode: "staff_portal_required" };
    }

    const nextProvider = user.passwordHash ? "hybrid" : "google";
    const nextGoogleId = user.googleId ?? googleSub;

    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: nextGoogleId,
        avatarUrl: avatarUrl ?? user.avatarUrl,
        authProvider: nextProvider,
        name: user.name?.trim() ? user.name : displayName,
      },
    });
  } else {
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
    });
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
