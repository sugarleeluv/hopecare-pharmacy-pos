export type SecurityLogModule =
  | "Auth"
  | "Kasir POS"
  | "Persetujuan Resep"
  | "Inventori"
  | "Keuangan"
  | "Tim & Staf";

export type SecurityLogSeverity = "info" | "warning" | "critical";

export interface ClientDeviceContext {
  deviceType: string;
  deviceModel: string | null;
  os: string;
  browser: string;
  screenResolution: string | null;
  timezone: string | null;
  architecture?: string | null;
}

export interface SecurityLogRecord {
  id: string;
  user_id: string | null;
  actor_name: string;
  actor_role: string;
  module: SecurityLogModule | string;
  action: string;
  severity: SecurityLogSeverity;
  ip_address: string | null;
  location: string | null;
  device_type: string | null;
  device_model: string | null;
  os: string | null;
  browser: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface RecordSecurityLogInput {
  module: SecurityLogModule;
  action: string;
  severity?: SecurityLogSeverity;
  metadata?: Record<string, unknown>;
  actorName?: string;
  actorRole?: string;
  userId?: string | null;
  clientContext?: ClientDeviceContext;
}

interface NavigatorUABrandVersion {
  brand: string;
  version: string;
}

interface NavigatorUADataHighEntropy {
  platform?: string;
  platformVersion?: string;
  model?: string;
  architecture?: string;
  fullVersionList?: NavigatorUABrandVersion[];
}

interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    mobile?: boolean;
    platform?: string;
    brands?: NavigatorUABrandVersion[];
    getHighEntropyValues?: (hints: string[]) => Promise<NavigatorUADataHighEntropy>;
  };
}

function majorVersion(ver?: string | null): string {
  if (!ver) return "";
  return ver.trim().split(/[._]/)[0] || "";
}

function pickBrowserFromBrands(
  brands?: NavigatorUABrandVersion[]
): string | null {
  if (!brands || brands.length === 0) return null;
  const meaningful = brands.filter(
    (b) => b.brand && !/not.*brand|not\s*a/i.test(b.brand)
  );
  const priority: Array<{ match: RegExp; label: string }> = [
    { match: /microsoft edge/i, label: "Edge" },
    { match: /brave/i, label: "Brave" },
    { match: /opera/i, label: "Opera" },
    { match: /google chrome/i, label: "Chrome" },
    { match: /chromium/i, label: "Chromium" },
  ];
  for (const rule of priority) {
    const found = meaningful.find((b) => rule.match.test(b.brand));
    if (found) {
      const maj = majorVersion(found.version);
      return maj ? `${rule.label} ${maj}` : rule.label;
    }
  }
  return null;
}

function parseBrowserFromUserAgent(ua: string): string {
  const patterns: Array<{ regex: RegExp; label: string }> = [
    { regex: /Edg\/(\d+)/i, label: "Edge" },
    { regex: /OPR\/(\d+)/i, label: "Opera" },
    { regex: /CriOS\/(\d+)/i, label: "Chrome" },
    { regex: /FxiOS\/(\d+)/i, label: "Firefox" },
    { regex: /Firefox\/(\d+)/i, label: "Firefox" },
    { regex: /Chrome\/(\d+)/i, label: "Chrome" },
    { regex: /Version\/(\d+).*Safari/i, label: "Safari" },
  ];
  for (const p of patterns) {
    const m = ua.match(p.regex);
    if (m) return `${p.label} ${m[1]}`;
  }
  if (/Safari/i.test(ua)) return "Safari";
  return "Unknown Browser";
}

function parseOsFromUserAgent(ua: string): string {
  const iosMatch = ua.match(/(?:iPhone|CPU(?:\s+iPhone)?)\s+OS\s+(\d+)[._]/i);
  if (iosMatch) return `iOS ${iosMatch[1]}`;

  const ipadMatch = ua.match(/iPad.*OS\s+(\d+)[._]/i);
  if (ipadMatch) return `iPadOS ${ipadMatch[1]}`;

  const androidMatch = ua.match(/Android\s+(\d+)/i);
  if (androidMatch) return `Android ${androidMatch[1]}`;

  const macMatch = ua.match(/Mac OS X\s+(\d+)[._]/i);
  if (macMatch) return `macOS ${macMatch[1]}`;

  if (/Windows NT 10\.0/i.test(ua)) return "Windows 10/11";
  if (/Windows NT 6\.3/i.test(ua)) return "Windows 8.1";
  if (/Windows NT 6\.1/i.test(ua)) return "Windows 7";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux/i.test(ua)) return "Linux";
  return "Unknown OS";
}

function inferFallbackModel(
  ua: string,
  osLabel: string,
  deviceType: string,
  arch?: string | null
): string | null {
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  const androidModel = ua.match(/Android\s+[^;]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
  if (androidModel && androidModel[1]) {
    const cleaned = androidModel[1].trim();
    if (cleaned && cleaned.toLowerCase() !== "k") return cleaned;
  }

  const osLower = osLabel.toLowerCase();
  const archLower = (arch || "").toLowerCase();

  if (osLower.includes("macos") || osLower.includes("mac os")) {
    if (archLower.includes("arm")) return "Mac (Apple Silicon)";
    if (archLower.includes("x86") || archLower.includes("intel")) return "Mac (Intel)";
    return "Mac Desktop";
  }
  if (osLower.includes("windows")) {
    if (archLower.includes("arm")) return "Windows PC (ARM64)";
    if (archLower.includes("x86") || archLower.includes("64")) return "Windows PC (x64)";
    return "Windows PC";
  }
  if (osLower.includes("linux")) return "Linux PC";
  if (osLower.includes("chromeos")) return "Chromebook";
  if (deviceType === "Tablet") return "Tablet";
  if (deviceType === "Mobile") return "Mobile Phone";
  return "Desktop";
}

/**
 * Collects high-entropy client device metadata via Chromium Client Hints
 * (distinguishing Windows 11 vs Windows 10) with UA fallbacks for Safari/Firefox.
 */
export async function collectClientDeviceContext(): Promise<
  ClientDeviceContext | undefined
> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return undefined;
  }

  const ua = navigator.userAgent || "";
  const nav = navigator as NavigatorWithUAData;
  const screenResolution =
    window.screen?.width && window.screen?.height
      ? `${window.screen.width}x${window.screen.height}`
      : null;

  let timezone: string | null = null;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    timezone = null;
  }

  let high: NavigatorUADataHighEntropy | null = null;
  if (nav.userAgentData?.getHighEntropyValues) {
    try {
      high = await nav.userAgentData.getHighEntropyValues([
        "platform",
        "platformVersion",
        "model",
        "architecture",
        "fullVersionList",
      ]);
    } catch {
      high = null;
    }
  }

  // Device type
  const isIpadTouch =
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1;
  let deviceType = "Desktop";
  if (isIpadTouch || /iPad|Tablet|PlayBook|Silk/i.test(ua)) {
    deviceType = "Tablet";
  } else if (nav.userAgentData?.mobile || /Mobi|iPhone|Android/i.test(ua)) {
    deviceType = "Mobile";
  }

  // OS (accurately distinguishing Windows 11 vs Windows 10 via platformVersion >= 13)
  let os = parseOsFromUserAgent(ua);
  const platform = (high?.platform || nav.userAgentData?.platform || "").trim();
  const platformVer = (high?.platformVersion || "").trim();
  if (platform) {
    const platLower = platform.toLowerCase();
    if (platLower === "windows") {
      if (platformVer) {
        const maj = parseInt(platformVer.split(".")[0], 10);
        if (!Number.isNaN(maj)) {
          os = maj >= 13 ? "Windows 11" : maj >= 1 ? "Windows 10" : "Windows";
        } else {
          os = "Windows";
        }
      }
    } else if (platLower === "macos") {
      const maj = majorVersion(platformVer);
      os = maj ? `macOS ${maj}` : "macOS";
    } else if (platLower === "android") {
      const maj = majorVersion(platformVer);
      os = maj ? `Android ${maj}` : "Android";
    } else if (platLower === "chrome os" || platLower === "chromeos") {
      os = "ChromeOS";
    } else if (platLower === "linux") {
      os = "Linux";
    }
  }
  if (isIpadTouch) {
    os = os.replace(/^macOS/i, "iPadOS");
  }

  // Browser + major version
  const browser =
    pickBrowserFromBrands(high?.fullVersionList) ||
    pickBrowserFromBrands(nav.userAgentData?.brands) ||
    parseBrowserFromUserAgent(ua);

  const architecture = high?.architecture?.trim() || null;
  const rawModel = high?.model?.trim() || "";
  const deviceModel = rawModel || inferFallbackModel(ua, os, deviceType, architecture);

  return {
    deviceType,
    deviceModel,
    os,
    browser,
    screenResolution,
    timezone,
    architecture,
  };
}

/**
 * Client-safe fail-safe audit logger.
 * Collects high-entropy device metadata on the browser and sends POST /api/security-logs
 * without blocking the UI or throwing errors.
 * For server Route Handlers / Server Actions, import `recordSecurityLogServer`
 * from `@/lib/security-log-server`.
 */
export async function recordSecurityLog(
  input: RecordSecurityLogInput
): Promise<SecurityLogRecord | null> {
  try {
    const clientContext =
      input.clientContext ?? (await collectClientDeviceContext());

    const metadata: Record<string, unknown> = {
      ...(input.metadata ?? {}),
    };
    if (clientContext?.screenResolution && metadata.screen_resolution === undefined) {
      metadata.screen_resolution = clientContext.screenResolution;
    }
    if (clientContext?.timezone && metadata.timezone === undefined) {
      metadata.timezone = clientContext.timezone;
    }
    if (clientContext?.deviceModel && metadata.device_model === undefined) {
      metadata.device_model = clientContext.deviceModel;
    }

    const res = await fetch("/api/security-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: input.module,
        action: input.action,
        severity: input.severity ?? "info",
        metadata,
        actorName: input.actorName,
        actorRole: input.actorRole,
        userId: input.userId,
        clientContext,
      }),
      keepalive: true,
    });

    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; log?: SecurityLogRecord }
      | null;
    return data?.log ?? null;
  } catch (err) {
    console.warn("[recordSecurityLog] non-blocking failure:", err);
    return null;
  }
}
