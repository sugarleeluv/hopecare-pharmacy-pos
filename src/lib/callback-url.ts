import { canAccessReports } from "./session-token";

const DISALLOWED_CUSTOMER_PREFIXES = [
  "/login",
  "/register",
  "/api",
  "/admin",
  "/staff",
  "/laporan",
];

const REPORT_PREFIXES = ["/admin/reports", "/laporan"];

export function isReportRoute(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const pathnameOnly = rawUrl.trim().split(/[?#]/)[0].toLowerCase();
  return REPORT_PREFIXES.some(
    (prefix) => pathnameOnly === prefix || pathnameOnly.startsWith(`${prefix}/`)
  );
}

/**
 * Validates and normalizes callbackUrl to prevent open redirects
 * and redirect loops. Allows report/admin paths only when role is authorized.
 */
export function sanitizeCallbackUrl(
  rawUrl: string | null | undefined,
  fallback = "/",
  options?: { role?: string | null }
): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();

  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback;
  }

  if (/[\r\n\t\\]/.test(trimmed)) {
    return fallback;
  }

  const pathnameOnly = trimmed.split(/[?#]/)[0].toLowerCase();

  if (
    canAccessReports(options?.role) &&
    (pathnameOnly === "/admin" ||
      pathnameOnly.startsWith("/admin/") ||
      pathnameOnly === "/laporan" ||
      pathnameOnly.startsWith("/laporan/"))
  ) {
    return trimmed;
  }

  if (
    DISALLOWED_CUSTOMER_PREFIXES.some(
      (prefix) => pathnameOnly === prefix || pathnameOnly.startsWith(`${prefix}/`)
    )
  ) {
    return fallback;
  }

  return trimmed;
}

/**
 * Preserves report callback URLs while on the /login screen prior to
 * knowing the authenticated user's role. Final role enforcement happens on login & route guard.
 */
export function sanitizeLoginCallbackUrl(
  rawUrl: string | null | undefined,
  fallback = "/"
): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\t\\]/.test(trimmed)
  ) {
    return fallback;
  }

  if (isReportRoute(trimmed)) {
    return trimmed;
  }

  return sanitizeCallbackUrl(trimmed, fallback);
}
