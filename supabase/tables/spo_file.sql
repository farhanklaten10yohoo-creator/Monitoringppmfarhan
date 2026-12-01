-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_file (
  no_subrpo text not null,
  pekerjaan text not null,
  no_spo text not null,
  tgl_artwork date,
  tgl_selesai2 date,
  tgl_materi date,
  nama text,
  nama_order text,
  g_order text,
  jml_hari numeric,
  status_order text,
  jns_order text,
  halaman numeric,
  no_fpms text,
  status_akhir text,
  nik_status_akhir text,
  nama_lengkap text,
  name text,
  tgl_status_akhir date,
  updated_at timestamp with time zone not null default now(),
  constraint spo_file_pkey PRIMARY KEY (no_subrpo, pekerjaan)
);

create index if not exists idx_spo_file_spo ON public.spo_file USING btree (no_spo, pekerjaan);

-- keamanan
alter table public.spo_file enable row level security;
drop policy if exists "spo_all_file" on public.spo_file;
create policy "spo_all_file" on public.spo_file for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_file to authenticated;
