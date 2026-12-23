import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getSupabasePublicConfig } from "./config";

export interface BufferedCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

/**
 * Creates a Supabase server client for Server Components, Server Actions,
 * and Route Handlers using Next.js 15 async cookies().
 */
export async function createClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error("SUPABASE_AUTH_NOT_CONFIGURED");
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where mutating cookies is not allowed.
        }
      },
    },
  });
}

/**
 * Creates a Supabase server client for Route Handlers that buffers cookie mutations
 * so they can be explicitly attached to a NextResponse (e.g. NextResponse.redirect).
 */
export function createRouteSupabaseClient(request: NextRequest) {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error("SUPABASE_AUTH_NOT_CONFIGURED");
  }

  const bufferedCookies: BufferedCookie[] = [];

  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          bufferedCookies.push({ name, value, options });
        });
      },
    },
  });

  function applyCookies(response: NextResponse): NextResponse {
    for (const { name, value, options } of bufferedCookies) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  return { supabase, applyCookies };
}
