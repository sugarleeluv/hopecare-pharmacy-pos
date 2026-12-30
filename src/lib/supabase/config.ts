export interface SupabasePublicConfig {
  url: string;
  key: string;
}

function cleanEnvValue(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (
    !trimmed ||
    trimmed.includes("your-project-id") ||
    trimmed.includes("[PROJECT-REF]") ||
    trimmed.includes("your-supabase")
  ) {
    return "";
  }
  return trimmed;
}

let warnedSecretKey = false;

export function isMisconfiguredSecretInPublicKey(): boolean {
  const pubKey = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const anonKey = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const chosen = pubKey || anonKey;
  return chosen.startsWith("sb_secret_");
}

/**
 * Reads Supabase public configuration using static process.env references
 * so Next.js can inline NEXT_PUBLIC_* variables in browser bundles.
 * Supports both the newer Publishable Key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
 * and the legacy Anon Key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
 * Rejects server secret keys (`sb_secret_*`) so they can never be exposed to browsers.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!url || !key) return null;

  if (key.startsWith("sb_secret_")) {
    if (typeof window === "undefined" && !warnedSecretKey) {
      warnedSecretKey = true;
      console.error(
        "[Supabase Config] NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY berisi secret key (sb_secret_...). " +
          "Ganti dengan Publishable Key (sb_publishable_...) atau Anon Key dari Supabase Dashboard."
      );
    }
    return null;
  }

  return { url, key };
}

export function isSupabaseAuthConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}
