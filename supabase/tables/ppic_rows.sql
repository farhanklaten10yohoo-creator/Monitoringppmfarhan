-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.ppic_rows (
  no_spo text not null,
  no_memo text not null default ''::text,
  nama_order text,
  oplah numeric,
  deadline date,
  deadline_revisi date,
  tiring_keterlambatan numeric,
  tanggal_memo date,
  keterangan text,
  updated_at timestamp with time zone not null default now(),
  constraint ppic_rows_pkey PRIMARY KEY (no_spo, no_memo)
);

create index if not exists idx_ppic_spo ON public.ppic_rows USING btree (no_spo);

-- keamanan
alter table public.ppic_rows enable row level security;
drop policy if exists "auth_all_ppic" on public.ppic_rows;
create policy "auth_all_ppic" on public.ppic_rows for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.ppic_rows to authenticated;
