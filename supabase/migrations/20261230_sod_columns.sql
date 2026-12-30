-- Segregation of Duties (SoD) & Token Revocation columns
-- Additive & idempotent migration (avoids prisma db push P4002 cross-schema FK issue on public.security_logs -> auth.users)

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS approved_by_pharmacist_id TEXT;
ALTER TABLE public.journal_entries ADD COLUMN IF NOT EXISTS created_by_id TEXT;
ALTER TABLE public.journal_entries ADD COLUMN IF NOT EXISTS posted_by_id TEXT;
ALTER TABLE public.journal_entries ADD COLUMN IF NOT EXISTS validated_by_id TEXT;
ALTER TABLE public.accounting_periods ADD COLUMN IF NOT EXISTS closed_by_id TEXT;
ALTER TABLE public.vendor_purchases ADD COLUMN IF NOT EXISTS created_by_id TEXT;
ALTER TABLE public.vendor_refunds ADD COLUMN IF NOT EXISTS requested_by_id TEXT;
ALTER TABLE public.vendor_refunds ADD COLUMN IF NOT EXISTS reviewed_by_id TEXT;
