import { headers } from "next/headers";
import { after, userAgent, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "./supabase-admin";
import type {
  ClientDeviceContext,
  RecordSecurityLogInput,
  SecurityLogRecord,
} from "./logger";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const GEO_CACHE_TTL_MS = 15 * 60 * 1000;
const geoCache = new Map<
  string,
  { ipAddress: string; location: string; isp: string | null; expiresAt: number }
>();

export const AUDIT_ACCEPT_CH_HEADER =
  "Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version, Sec-CH-UA-Arch";

export interface RequestAuditContext {
  ipAddress: string;
  location: string;
  isp: string | null;
  deviceType: string;
  deviceModel: string;
  os: string;
  browser: string;
  userAgentRaw: string;
}

function stripQuotes(value?: string | null): string {
  return (value || "").trim().replace(/^"+|"+$/g, "").trim();
}

export function formatActorRole(role?: string | null): string {
  const raw = (role || "").trim();
  switch (raw.toLowerCase()) {
    case "super_admin":
    case "super admin":
      return "Super Admin";
    case "owner":
      return "Owner";
    case "pharmacist":
    case "apoteker":
      return "Apoteker";
    case "cashier_admin":
    case "kasir":
      return "Kasir";
    case "accounting_staff":
    case "staf akuntansi":
      return "Staf Akuntansi";
    case "customer":
    case "pelanggan":
      return "Pelanggan";
    default:
      return raw || "Sistem";
  }
}

function normalizeIp(raw?: string | null): string {
  if (!raw) return "127.0.0.1";
  const first = raw.split(",")[0]?.trim() || "127.0.0.1";
  return first.replace(/^::ffff:/i, "");
}

function isLocalOrPrivateIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (
    !clean ||
    clean === "127.0.0.1" ||
    clean === "::1" ||
    clean === "localhost" ||
    clean === "0.0.0.0"
  ) {
    return true;
  }
  if (clean.startsWith("10.") || clean.startsWith("192.168.")) return true;
  if (clean.startsWith("172.")) {
    const secondOctet = Number(clean.split(".")[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function safeDecode(value?: string | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

interface IpWhoIsResponse {
  success?: boolean;
  ip?: string;
  city?: string;
  country_code?: string;
  country?: string;
  connection?: {
    isp?: string;
    org?: string;
  };
}

async function lookupIpWhoIs(
  targetIp?: string
): Promise<{ ipAddress: string; location: string; isp: string | null } | null> {
  const url = targetIp
    ? `https://ipwho.is/${encodeURIComponent(targetIp)}`
    : "https://ipwho.is/";

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(2000),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const data = (await res.json()) as IpWhoIsResponse;
    if (!data.success || !data.ip) return null;

    const city = data.city?.trim();
    const cc = data.country_code?.trim();
    const country = data.country?.trim();
    const location =
      city && cc ? `${city}, ${cc}` : cc || country || "Unknown Location";
    const isp = data.connection?.isp?.trim() || data.connection?.org?.trim() || null;

    return {
      ipAddress: data.ip,
      location,
      isp,
    };
  } catch {
    return null;
  }
}

async function resolveNetworkContext(
  rawIp: string,
  headerStore: Headers
): Promise<{ ipAddress: string; location: string; isp: string | null }> {
  const isLocal = isLocalOrPrivateIp(rawIp);

  // 1. In production (non-local IP), prioritize hosting geo headers first
  if (!isLocal) {
    const vercelCity = safeDecode(headerStore.get("x-vercel-ip-city"));
    const vercelCountry = safeDecode(headerStore.get("x-vercel-ip-country"));
    if (vercelCity && vercelCountry) {
      return { ipAddress: rawIp, location: `${vercelCity}, ${vercelCountry}`, isp: null };
    }
    if (vercelCountry) {
      return { ipAddress: rawIp, location: vercelCountry, isp: null };
    }

    const cfCity = safeDecode(headerStore.get("cf-ipcity"));
    const cfCountry = safeDecode(headerStore.get("cf-ipcountry"));
    if (cfCity && cfCountry) {
      return { ipAddress: rawIp, location: `${cfCity}, ${cfCountry}`, isp: null };
    }
  }

  // 2. Check cache
  const cacheKey = isLocal ? "__localhost__" : rawIp;
  const cached = geoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ipAddress: cached.ipAddress,
      location: cached.location,
      isp: cached.isp,
    };
  }

  // 3. Fallback lookup via ipwho.is (no IP param on localhost to detect real public IP & ISP)
  const resolved = await lookupIpWhoIs(isLocal ? undefined : rawIp);
  if (resolved) {
    geoCache.set(cacheKey, {
      ...resolved,
      expiresAt: Date.now() + GEO_CACHE_TTL_MS,
    });
    return resolved;
  }

  const fallback = {
    ipAddress: rawIp,
    location: isLocal ? "Local Development" : "Unknown Location",
    isp: null,
  };
  geoCache.set(cacheKey, {
    ...fallback,
    expiresAt: Date.now() + 2 * 60 * 1000,
  });
  return fallback;
}

function formatDeviceType(raw?: string): string {
  switch ((raw || "").toLowerCase()) {
    case "mobile":
      return "Mobile";
    case "tablet":
      return "Tablet";
    case "smarttv":
      return "Smart TV";
    case "wearable":
      return "Wearable";
    case "console":
      return "Console";
    default:
      return "Desktop";
  }
}

function formatOsLabel(
  name?: string,
  version?: string,
  headerStore?: Headers
): string {
  const chPlatform = stripQuotes(headerStore?.get("sec-ch-ua-platform")).toLowerCase();
  const chPlatformVer = stripQuotes(headerStore?.get("sec-ch-ua-platform-version"));
  if (chPlatform === "windows" && chPlatformVer) {
    const major = Number(chPlatformVer.split(".")[0]);
    if (!Number.isNaN(major)) {
      if (major >= 13) return "Windows 11";
      if (major >= 1) return "Windows 10";
    }
  }
  if (!name) return "Unknown OS";
  const cleanName = name.trim();
  const cleanVer = (version || "").trim();
  if (cleanName === "Windows" && cleanVer === "10") return "Windows 10/11";
  if (cleanName === "Mac OS") return cleanVer ? `macOS ${cleanVer.split(".")[0]}` : "macOS";
  return cleanVer ? `${cleanName} ${cleanVer.split(".")[0]}` : cleanName;
}

function resolveDeviceModel(
  ua: ReturnType<typeof userAgent>,
  headerStore: Headers,
  deviceType: string
): string {
  const chModel = stripQuotes(headerStore.get("sec-ch-ua-model"));
  const uaVendor = (ua.device?.vendor || "").trim();
  const uaModel = (ua.device?.model || "").trim();

  if (chModel) {
    if (uaVendor && !chModel.toLowerCase().startsWith(uaVendor.toLowerCase())) {
      return `${uaVendor} ${chModel}`;
    }
    return chModel;
  }

  if (uaModel) {
    if (uaVendor && !uaModel.toLowerCase().startsWith(uaVendor.toLowerCase())) {
      return `${uaVendor} ${uaModel}`;
    }
    return uaModel;
  }

  const osName = (ua.os?.name || "").toLowerCase();
  const chPlatform = stripQuotes(headerStore.get("sec-ch-ua-platform")).toLowerCase();
  const effectiveOs = osName || chPlatform;
  const arch = (
    stripQuotes(headerStore.get("sec-ch-ua-arch")) ||
    ua.cpu?.architecture ||
    ""
  ).toLowerCase();

  if (effectiveOs.includes("mac os") || effectiveOs === "macos") {
    if (arch.includes("arm")) return "Mac (Apple Silicon)";
    if (arch.includes("x86") || arch.includes("intel")) return "Mac (Intel)";
    return "Mac Desktop";
  }
  if (effectiveOs.includes("windows")) {
    if (arch.includes("arm")) return "Windows PC (ARM64)";
    if (arch.includes("x86") || arch.includes("amd64") || arch.includes("64")) {
      return "Windows PC (x64)";
    }
    return "Windows PC";
  }
  if (
    effectiveOs.includes("linux") ||
    effectiveOs.includes("ubuntu") ||
    effectiveOs.includes("debian") ||
    effectiveOs.includes("fedora")
  ) {
    return "Linux PC";
  }
  if (effectiveOs.includes("chrome os") || effectiveOs.includes("chromium os")) {
    return "Chromebook";
  }
  if (effectiveOs.includes("ios")) {
    return deviceType === "Tablet" ? "iPad" : "iPhone";
  }
  if (effectiveOs.includes("android")) {
    return deviceType === "Tablet" ? "Android Tablet" : "Android Phone";
  }

  return deviceType || "Desktop";
}

function formatBrowserLabel(name?: string, version?: string): string {
  if (!name) return "Unknown Browser";
  let clean = name.trim();
  if (clean === "Mobile Safari") clean = "Safari";
  if (clean === "Chrome Headless") clean = "Chrome";
  const maj = (version || "").trim().split(".")[0];
  return maj ? `${clean} ${maj}` : clean;
}

export async function extractRequestAuditContext(
  request?: NextRequest | Request
): Promise<RequestAuditContext> {
  const headerStore = request ? request.headers : await headers();
  const userAgentRaw = headerStore.get("user-agent") || "";

  const parsedSource =
    request ?? new Request("http://localhost", { headers: headerStore });
  const ua = userAgent(parsedSource);

  const rawIp = normalizeIp(
    headerStore.get("x-forwarded-for") ||
      headerStore.get("x-real-ip") ||
      headerStore.get("cf-connecting-ip")
  );
  const net = await resolveNetworkContext(rawIp, headerStore);
  const deviceType = formatDeviceType(ua.device?.type);
  const deviceModel = resolveDeviceModel(ua, headerStore, deviceType);

  return {
    ipAddress: net.ipAddress,
    location: net.location,
    isp: net.isp,
    deviceType,
    deviceModel,
    os: formatOsLabel(ua.os?.name, ua.os?.version, headerStore),
    browser: formatBrowserLabel(ua.browser?.name, ua.browser?.version),
    userAgentRaw: userAgentRaw || "Unknown",
  };
}

/**
 * Fail-safe broadcast via Supabase Realtime REST endpoint so connected
 * /log-keamanan tabs receive new logs immediately even when RLS blocks
 * anonymous postgres_changes streams.
 */
async function broadcastSecurityLog(record: SecurityLogRecord): Promise<void> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !serviceKey) return;

    await fetch(`${url.replace(/\/$/, "")}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: "security-logs-realtime",
            event: "new_security_log",
            payload: record,
          },
        ],
      }),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
  } catch {
    // Non-blocking broadcast fallback
  }
}

export async function insertSecurityLogServer(
  input: RecordSecurityLogInput & { clientContext?: ClientDeviceContext },
  request?: NextRequest | Request
): Promise<{
  ok: boolean;
  id?: string;
  log?: SecurityLogRecord;
  error?: string;
}> {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return { ok: false, error: "Supabase admin client not configured" };
    }

    const ctx = await extractRequestAuditContext(request);
    const cc = input.clientContext;
    const rawUserId = input.userId?.trim() || null;
    const isUuid = Boolean(rawUserId && UUID_REGEX.test(rawUserId));

    const finalDeviceType = cc?.deviceType?.trim() || ctx.deviceType;
    const finalDeviceModel = cc?.deviceModel?.trim() || ctx.deviceModel;
    const finalOs = cc?.os?.trim() || ctx.os;
    const finalBrowser = cc?.browser?.trim() || ctx.browser;

    const metadata: Record<string, unknown> = {
      ...(input.metadata || {}),
    };
    if (rawUserId && !isUuid && metadata.actorUserId === undefined) {
      metadata.actorUserId = rawUserId;
    }
    if (ctx.isp && metadata.isp === undefined) {
      metadata.isp = ctx.isp;
    }
    if (cc?.screenResolution && metadata.screen_resolution === undefined) {
      metadata.screen_resolution = cc.screenResolution;
    }
    if (cc?.timezone && metadata.timezone === undefined) {
      metadata.timezone = cc.timezone;
    }
    if (finalDeviceModel && metadata.device_model === undefined) {
      metadata.device_model = finalDeviceModel;
    }

    const { data, error } = await supabaseAdmin
      .from("security_logs")
      .insert({
        user_id: isUuid ? rawUserId : null,
        actor_name: (input.actorName || "Sistem HopeCare").trim(),
        actor_role: formatActorRole(input.actorRole),
        module: input.module,
        action: input.action.trim(),
        severity: input.severity || "info",
        ip_address: ctx.ipAddress,
        location: ctx.location,
        device_type: finalDeviceType,
        device_model: finalDeviceModel,
        os: finalOs,
        browser: finalBrowser,
        user_agent: ctx.userAgentRaw,
        metadata,
      })
      .select("*")
      .single();

    if (error || !data) {
      console.warn("[security-logs] insert skipped:", error?.message);
      return { ok: false, error: error?.message || "Insert failed" };
    }

    const record = data as SecurityLogRecord;
    await broadcastSecurityLog(record);

    return { ok: true, id: record.id, log: record };
  } catch (err) {
    console.warn("[security-logs] unexpected error:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/**
 * Fail-safe server-side audit logger for API Route Handlers and Server Actions.
 */
export async function recordSecurityLogServer(
  input: RecordSecurityLogInput,
  request?: NextRequest | Request
): Promise<void> {
  const pending = insertSecurityLogServer(input, request);
  try {
    // Pemanggil memakai `void`; tanpa after() fungsi serverless bisa berhenti sebelum log tersimpan
    after(() => pending);
  } catch {
    // Di luar konteks request (mis. skrip) after() tidak tersedia
  }
  await pending;
}
