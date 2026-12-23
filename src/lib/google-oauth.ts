import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

export const OAUTH_STATE_COOKIE_NAME = "hopecare_oauth_state";

export interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  callbackUrl: string;
  mode: "login" | "register";
  exp: number;
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

function getOAuthSigningSecret(): string {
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

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function getGoogleClientConfig(): {
  clientId: string;
  clientSecret: string;
} {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_OAUTH_NOT_CONFIGURED");
  }
  return { clientId, clientSecret };
}

export function getGoogleRedirectUri(requestOrigin: string): string {
  const explicit = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  return `${requestOrigin}/api/auth/google/callback`;
}

export function generateOAuthState(): string {
  return randomBytes(24).toString("hex");
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function signOAuthStatePayload(
  payload: Omit<OAuthStatePayload, "exp">,
  ttlSeconds = 600
): string {
  const full: OAuthStatePayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = createHmac("sha256", getOAuthSigningSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyOAuthStateToken(
  token: string | undefined | null
): OAuthStatePayload | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  try {
    const expectedSig = createHmac("sha256", getOAuthSigningSecret())
      .update(body)
      .digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as OAuthStatePayload;

    if (!parsed.state || !parsed.codeVerifier || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<GoogleUserProfile> {
  const { clientId, clientSecret } = getGoogleClientConfig();

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
      code_verifier: params.codeVerifier,
    }),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    throw new Error("GOOGLE_TOKEN_EXCHANGE_FAILED");
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    id_token?: string;
  };

  if (!tokenData.access_token) {
    throw new Error("GOOGLE_TOKEN_MISSING");
  }

  // Defense-in-depth: validate id_token audience matches our GOOGLE_CLIENT_ID
  if (tokenData.id_token && tokenData.id_token.includes(".")) {
    const parts = tokenData.id_token.split(".");
    if (parts.length === 3) {
      try {
        const claims = JSON.parse(
          Buffer.from(parts[1], "base64url").toString("utf8")
        ) as { aud?: string };
        if (claims.aud && claims.aud !== clientId) {
          throw new Error("GOOGLE_AUDIENCE_MISMATCH");
        }
      } catch (err) {
        if (err instanceof Error && err.message === "GOOGLE_AUDIENCE_MISMATCH") {
          throw err;
        }
      }
    }
  }

  const userinfoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    cache: "no-store",
  });

  if (!userinfoRes.ok) {
    throw new Error("GOOGLE_USERINFO_FAILED");
  }

  const profile = (await userinfoRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!profile.sub || !profile.email) {
    throw new Error("GOOGLE_PROFILE_INCOMPLETE");
  }

  return {
    sub: profile.sub,
    email: profile.email.trim().toLowerCase(),
    emailVerified: Boolean(profile.email_verified),
    name:
      profile.name?.trim() ||
      profile.email.split("@")[0] ||
      "Pelanggan HopeCare",
    picture: profile.picture?.trim() || null,
  };
}
