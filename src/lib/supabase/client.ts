import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "./config";

/**
 * Creates a Supabase browser client using @supabase/ssr.
 * Always uses the PKCE flow and stores the code verifier & session in cookies
 * so Next.js Route Handlers (/auth/callback) can complete exchangeCodeForSession.
 */
export function createClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error("SUPABASE_AUTH_NOT_CONFIGURED");
  }
  return createBrowserClient(config.url, config.key);
}
