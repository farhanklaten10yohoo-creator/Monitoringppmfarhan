-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_bp_meta (
  no_spo text not null,
  tidak_butuh boolean not null default false,
  updated_at timestamp with time zone not null default now(),
  constraint spo_bp_meta_pkey PRIMARY KEY (no_spo)
);

-- keamanan
alter table public.spo_bp_meta enable row level security;
drop policy if exists "spo_all_bp_meta" on public.spo_bp_meta;
create policy "spo_all_bp_meta" on public.spo_bp_meta for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_bp_meta to authenticated;
