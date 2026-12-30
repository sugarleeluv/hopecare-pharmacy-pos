-- =====================================================================
-- HopeCare Apotek Portal Internal — Security & Activity Audit Log Table
-- Append-only table with strict Row Level Security (RLS)
-- =====================================================================

create extension if not exists pgcrypto;

create table if not exists public.security_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references auth.users(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  module text not null,
  action text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  ip_address text null,
  location text null,
  device_type text null,
  device_model text null,
  os text null,
  browser text null,
  user_agent text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_security_logs_created_at
  on public.security_logs (created_at desc);

create index if not exists idx_security_logs_module_created_at
  on public.security_logs (module, created_at desc);

create index if not exists idx_security_logs_severity_created_at
  on public.security_logs (severity, created_at desc);

-- Enable Row Level Security
alter table public.security_logs enable row level security;

-- SELECT: Hanya Super Admin / Owner
drop policy if exists "security_logs_select_super_admin" on public.security_logs;
create policy "security_logs_select_super_admin"
  on public.security_logs
  for select
  to authenticated
  using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('Super Admin', 'Owner', 'super_admin')
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') in ('Super Admin', 'Owner', 'super_admin')
    or exists (
      select 1
      from public.users u
      where u.id::text = auth.uid()::text
        and u.role in ('Super Admin', 'Owner', 'super_admin')
    )
  );

-- INSERT: Hanya staf internal terautentikasi (service_role otomatis bypass RLS)
drop policy if exists "security_logs_insert_authenticated" on public.security_logs;
create policy "security_logs_insert_authenticated"
  on public.security_logs
  for insert
  to authenticated
  with check (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in (
      'Super Admin', 'Owner', 'super_admin', 'accounting_staff', 'pharmacist', 'cashier_admin'
    )
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') in (
      'Super Admin', 'Owner', 'super_admin', 'accounting_staff', 'pharmacist', 'cashier_admin'
    )
    or exists (
      select 1
      from public.users u
      where u.id::text = auth.uid()::text
        and u.role in (
          'Super Admin', 'Owner', 'super_admin', 'accounting_staff', 'pharmacist', 'cashier_admin'
        )
    )
  );

-- APPEND-ONLY: Larang UPDATE & DELETE demi integritas audit
drop policy if exists "security_logs_no_update" on public.security_logs;
drop policy if exists "security_logs_no_delete" on public.security_logs;
revoke update, delete on public.security_logs from anon, authenticated;

-- Explicit table grants for Supabase PostgREST roles
grant usage on schema public to anon, authenticated, service_role;
grant select, insert on public.security_logs to authenticated;
grant select, insert on public.security_logs to service_role;

-- Ensure device_model column exists on already-created tables
alter table public.security_logs
  add column if not exists device_model text null;

-- Enable Supabase Realtime publication for live audit log updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'security_logs'
  ) then
    alter publication supabase_realtime add table public.security_logs;
  end if;
end $$;

-- Reload Supabase PostgREST schema cache so API detects the table immediately
notify pgrst, 'reload schema';
