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

/**
 * Reads Supabase public configuration using static process.env references
 * so Next.js can inline NEXT_PUBLIC_* variables in browser bundles.
 * Supports both the newer Publishable Key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
 * and the legacy Anon Key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
 */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseAuthConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}
