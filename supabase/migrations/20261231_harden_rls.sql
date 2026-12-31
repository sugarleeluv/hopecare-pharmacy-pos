-- 1. user_metadata bisa diubah sendiri oleh pengguna (supabase.auth.updateUser), jadi tidak boleh
--    dipakai untuk menentukan peran. Hanya app_metadata dan tabel users yang dipercaya.
drop policy if exists "security_logs_select_super_admin" on public.security_logs;
create policy "security_logs_select_super_admin"
  on public.security_logs for select to authenticated
  using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('Super Admin', 'Owner', 'super_admin')
    or exists (
      select 1 from public.users u
      where u.id::text = auth.uid()::text and u.role in ('Super Admin', 'Owner', 'super_admin')
    )
  );

-- Log hanya ditulis server lewat service_role (bypass RLS).
drop policy if exists "security_logs_insert_authenticated" on public.security_logs;
revoke insert on public.security_logs from anon, authenticated;

-- 2. Tutup akses REST publik ke tabel aplikasi. Prisma (pemilik tabel) dan service_role tidak terpengaruh.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

notify pgrst, 'reload schema';
