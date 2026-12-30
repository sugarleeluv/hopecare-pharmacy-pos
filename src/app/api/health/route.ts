import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

type DbHostType =
  | "supabase-pooler-6543"
  | "supabase-pooler-5432"
  | "supabase-direct"
  | "other"
  | "missing";

function detectDbHostType(): DbHostType {
  const raw = process.env.DATABASE_URL?.trim().replace(/^["']+|["']+$/g, "");
  if (!raw) return "missing";
  try {
    const parsed = new URL(raw);
    if (parsed.hostname.includes("pooler.supabase.com")) {
      return parsed.port === "5432"
        ? "supabase-pooler-5432"
        : "supabase-pooler-6543";
    }
    if (parsed.hostname.includes("supabase.co")) {
      return "supabase-direct";
    }
    return "other";
  } catch {
    return "other";
  }
}

function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_URL]").slice(0, 180);
}

export async function GET() {
  const env = {
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    hasDirectUrl: Boolean(process.env.DIRECT_URL?.trim()),
    hasAuthSecret: Boolean(
      process.env.AUTH_SECRET?.trim() &&
        process.env.AUTH_SECRET.trim().length >= 16
    ),
    hasSupabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()),
    hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
    dbHostType: detectDbHostType(),
  };

  let prismaStatus: { ok: boolean; code?: string; error?: string } = { ok: false };
  try {
    await prisma.$queryRaw`SELECT 1`;
    prismaStatus = { ok: true };
  } catch (err) {
    const e =
      err && typeof err === "object"
        ? (err as { name?: string; code?: string })
        : {};
    prismaStatus = {
      ok: false,
      code: e.code || e.name || "PRISMA_ERROR",
      error: sanitizeErrorMessage(err),
    };
  }

  let supabaseAdminStatus: { ok: boolean; error?: string } = { ok: false };
  const sb = getSupabaseAdmin();
  if (!sb) {
    supabaseAdminStatus = { ok: false, error: "NOT_CONFIGURED" };
  } else {
    try {
      const { error } = await sb.from("branches").select("id").limit(1);
      if (error) {
        supabaseAdminStatus = { ok: false, error: error.message.slice(0, 180) };
      } else {
        supabaseAdminStatus = { ok: true };
      }
    } catch (err) {
      supabaseAdminStatus = { ok: false, error: sanitizeErrorMessage(err) };
    }
  }

  const ok = prismaStatus.ok && supabaseAdminStatus.ok;
  return NextResponse.json(
    {
      ok,
      env,
      prisma: prismaStatus,
      supabaseAdmin: supabaseAdminStatus,
    },
    { status: ok ? 200 : 503 }
  );
}
