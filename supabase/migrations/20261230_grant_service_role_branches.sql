-- Allow server-side Supabase Admin HTTPS fallback in src/app/api/branches/route.ts
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON TABLE public.branches TO service_role;
