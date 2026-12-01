-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_data (
  no_sp text not null default ''::text,
  no_spo text not null,
  no_subspo text not null default ''::text,
  tgl_spo date,
  nama_pemesan text,
  oplah numeric,
  ukuran_jadi text,
  nama_order text,
  deadline date,
  status_order text,
  jenis_pekerjaan text,
  jumlah_hal numeric,
  asal_kertas text,
  kode_bahan text not null default ''::text,
  nama_bahan text,
  kebutuhan numeric,
  ukuran_potong text,
  mesin text,
  jumlah_plat numeric,
  jenis_cetak text,
  jumlah_mata numeric,
  updated_at timestamp with time zone not null default now(),
  constraint spo_data_pkey PRIMARY KEY (no_sp, no_subspo, kode_bahan)
);

create index if not exists idx_spo_data_kode ON public.spo_data USING btree (kode_bahan);

create index if not exists idx_spo_data_spo ON public.spo_data USING btree (no_spo);

-- keamanan
alter table public.spo_data enable row level security;
drop policy if exists "spo_all_data" on public.spo_data;
create policy "spo_all_data" on public.spo_data for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_data to authenticated;
