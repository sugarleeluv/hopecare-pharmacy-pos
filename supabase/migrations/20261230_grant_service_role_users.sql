-- Allow server-side Supabase Admin HTTPS fallback in src/lib/supabase/sync-user.ts
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.users TO service_role;
