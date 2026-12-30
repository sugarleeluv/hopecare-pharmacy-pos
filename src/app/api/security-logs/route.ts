import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromCookies, requireRoles } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  AUDIT_ACCEPT_CH_HEADER,
  insertSecurityLogServer,
} from "@/lib/security-log-server";

const AUDIT_HEADERS = { "Accept-CH": AUDIT_ACCEPT_CH_HEADER };

// Simple in-memory rate limit for unauthenticated Auth event logging
const unauthPostBuckets = new Map<string, { count: number; resetAt: number }>();
const UNAUTH_RATE_LIMIT = 10;
const UNAUTH_WINDOW_MS = 60_000;

function isUnauthRateLimited(request: NextRequest): boolean {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const bucket = unauthPostBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    unauthPostBuckets.set(ip, { count: 1, resetAt: now + UNAUTH_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > UNAUTH_RATE_LIMIT;
}

const ALLOWED_MODULES = [
  "Auth",
  "Kasir POS",
  "Persetujuan Resep",
  "Inventori",
  "Keuangan",
  "Tim & Staf",
] as const;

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

const createLogSchema = z.object({
  module: z.enum(ALLOWED_MODULES),
  action: z.string().trim().min(1).max(240),
  severity: z.enum(["info", "warning", "critical"]).optional().default("info"),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
  actorName: z.string().trim().max(120).optional(),
  actorRole: z.string().trim().max(80).optional(),
  userId: z.string().trim().max(120).optional().nullable(),
  clientContext: clientContextSchema,
});

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code || "";
  const msg = (error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("could not find the table") ||
    msg.includes("relation \"public.security_logs\" does not exist")
  );
}

function getRangeStartIso(range: string): string | null {
  const now = new Date();
  if (range === "today") {
    const startWib = new Date(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now) + "T00:00:00+07:00"
    );
    return startWib.toISOString();
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Payload log keamanan tidak valid" },
        { status: 400 }
      );
    }

    if (parsed.data.module !== "Auth") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Endpoint ini hanya menerima log modul Auth. Aktivitas operasional dicatat langsung oleh server.",
        },
        { status: 403, headers: AUDIT_HEADERS }
      );
    }

    const session = await getSessionFromCookies();

    if (!session && isUnauthRateLimited(request)) {
      return NextResponse.json(
        { ok: false, error: "Terlalu banyak permintaan log. Coba lagi sebentar." },
        { status: 429, headers: AUDIT_HEADERS }
      );
    }

    const effectiveSeverity =
      !session && parsed.data.severity === "critical"
        ? "warning"
        : parsed.data.severity;

    const result = await insertSecurityLogServer(
      {
        module: parsed.data.module,
        action: parsed.data.action,
        severity: effectiveSeverity,
        metadata: parsed.data.metadata,
        actorName: session?.name ?? parsed.data.actorName ?? "Pengguna Tidak Dikenal",
        actorRole: session ? session.role : "Auth",
        userId: session?.userId ?? null,
        clientContext: parsed.data.clientContext
          ? {
              deviceType: parsed.data.clientContext.deviceType,
              deviceModel: parsed.data.clientContext.deviceModel ?? null,
              os: parsed.data.clientContext.os,
              browser: parsed.data.clientContext.browser,
              screenResolution: parsed.data.clientContext.screenResolution ?? null,
              timezone: parsed.data.clientContext.timezone ?? null,
              architecture: parsed.data.clientContext.architecture ?? null,
            }
          : undefined,
      },
      request
    );

    return NextResponse.json(result, {
      status: result.ok ? 201 : 200,
      headers: AUDIT_HEADERS,
    });
  } catch (err) {
    console.warn("POST /api/security-logs failed:", err);
    return NextResponse.json({ ok: false }, { status: 200, headers: AUDIT_HEADERS });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          logs: [],
          pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
          metrics: { todayTotal: 0, warningCount: 0, criticalCount: 0 },
          tableMissing: true,
          setupHint: "Konfigurasi Supabase service role belum tersedia.",
        },
        { headers: AUDIT_HEADERS }
      );
    }

    const sp = request.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const moduleFilter = (sp.get("module") || "all").trim();
    const severityFilter = (sp.get("severity") || "all").trim();
    const range = (sp.get("range") || "7d").trim();
    const format = (sp.get("format") || "json").trim().toLowerCase();
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || "15") || 15));

    const startIso = getRangeStartIso(range);
    const todayStartIso = getRangeStartIso("today");

    let listQuery = supabaseAdmin
      .from("security_logs")
      .select(
        "id, user_id, actor_name, actor_role, module, action, severity, ip_address, location, device_type, device_model, os, browser, user_agent, metadata, created_at",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });

    if (moduleFilter && moduleFilter !== "all") {
      listQuery = listQuery.eq("module", moduleFilter);
    }
    if (severityFilter && severityFilter !== "all") {
      listQuery = listQuery.eq("severity", severityFilter);
    }
    if (startIso) {
      listQuery = listQuery.gte("created_at", startIso);
    }
    if (q) {
      const sanitized = q.replace(/[%_,()]/g, " ").trim();
      if (sanitized) {
        listQuery = listQuery.or(
          `actor_name.ilike.%${sanitized}%,action.ilike.%${sanitized}%,device_model.ilike.%${sanitized}%,ip_address.ilike.%${sanitized}%,location.ilike.%${sanitized}%`
        );
      }
    }

    if (format === "csv") {
      const { data: csvRows, error: csvError } = await listQuery.limit(1000);
      if (isMissingTableError(csvError)) {
        return NextResponse.json(
          { error: "Tabel security_logs belum dibuat di Supabase." },
          { status: 400 }
        );
      }
      if (csvError) {
        return NextResponse.json(
          { error: "Gagal mengekspor CSV log keamanan." },
          { status: 500 }
        );
      }

      const header = [
        "Waktu (WIB)",
        "Aktor",
        "Peran",
        "Modul",
        "Aksi",
        "Severity",
        "IP Address",
        "Lokasi",
        "Perangkat",
        "OS",
        "Browser",
        "Metadata",
      ];
      const lines = [header.map(escapeCsvCell).join(",")];
      for (const row of csvRows || []) {
        lines.push(
          [
            row.created_at,
            row.actor_name,
            row.actor_role,
            row.module,
            row.action,
            row.severity,
            row.ip_address ?? "",
            row.location ?? "",
            row.device_type ?? "",
            row.os ?? "",
            row.browser ?? "",
            JSON.stringify(row.metadata ?? {}),
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
      const csvContent = "\uFEFF" + lines.join("\r\n");
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="hopecare-security-logs-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const [{ data: rows, count, error: listError }, todayRes, warningRes, criticalRes] =
      await Promise.all([
        listQuery.range(from, to),
        supabaseAdmin
          .from("security_logs")
          .select("id", { count: "exact", head: true })
          .gte("created_at", todayStartIso!),
        startIso
          ? supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "warning")
              .gte("created_at", startIso)
          : supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "warning"),
        startIso
          ? supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "critical")
              .gte("created_at", startIso)
          : supabaseAdmin
              .from("security_logs")
              .select("id", { count: "exact", head: true })
              .eq("severity", "critical"),
      ]);

    if (isMissingTableError(listError)) {
      return NextResponse.json(
        {
          logs: [],
          pagination: { page: 1, limit, total: 0, totalPages: 1 },
          metrics: { todayTotal: 0, warningCount: 0, criticalCount: 0 },
          tableMissing: true,
        },
        { headers: AUDIT_HEADERS }
      );
    }

    if (listError) {
      console.error("GET /api/security-logs error:", listError);
      return NextResponse.json(
        { error: "Gagal memuat data log keamanan" },
        { status: 500, headers: AUDIT_HEADERS }
      );
    }

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        logs: rows || [],
        pagination: { page, limit, total, totalPages },
        metrics: {
          todayTotal: todayRes.count ?? 0,
          warningCount: warningRes.count ?? 0,
          criticalCount: criticalRes.count ?? 0,
        },
        tableMissing: false,
      },
      { headers: AUDIT_HEADERS }
    );
  } catch (err) {
    console.error("GET /api/security-logs exception:", err);
    return NextResponse.json(
      { error: "Gagal memuat log keamanan" },
      { status: 500 }
    );
  }
}
