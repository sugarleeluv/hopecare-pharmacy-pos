export type UserRole =
  | "customer"
  | "pharmacist"
  | "cashier_admin"
  | "accounting_staff"
  | "super_admin";

export interface SessionPayload {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
  tokenVersion?: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = "hopecare_session";
export const STAFF_SESSION_COOKIE_NAME = "hopecare_staff_session";

function getSecret(): string {
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET environment variable must be set (minimum 16 characters) in production."
    );
  }
  return "dev-only-local-hopecare-secret-do-not-use-in-prod";
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(payload: Omit<SessionPayload, "exp">, ttlSeconds = 60 * 60 * 12): Promise<string> {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const enc = new TextEncoder();
  const bodyB64 = toBase64Url(enc.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey();
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(bodyB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${bodyB64}.${sigB64}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [bodyB64, sigB64] = token.split(".");
  if (!bodyB64 || !sigB64) return null;

  try {
    const enc = new TextEncoder();
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigCopy.buffer,
      enc.encode(bodyB64)
    );
    if (!valid) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(bodyB64));
    const parsed = JSON.parse(decoded) as SessionPayload;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const REPORT_ALLOWED_ROLES: UserRole[] = ["accounting_staff", "super_admin"];

export function isStaffRole(role: string | undefined | null): boolean {
  return (
    role === "pharmacist" ||
    role === "cashier_admin" ||
    role === "accounting_staff" ||
    role === "super_admin"
  );
}

export function canAccessReports(role: string | undefined | null): boolean {
  return role === "accounting_staff" || role === "super_admin";
}
