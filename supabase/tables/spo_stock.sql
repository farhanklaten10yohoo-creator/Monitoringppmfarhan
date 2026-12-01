-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.spo_stock (
  kode_bahan text not null,
  nama_bahan text,
  satuan text,
  tata_letak numeric,
  aktual numeric,
  selisih numeric,
  bayangan numeric,
  beban_spo numeric,
  beban_opb numeric,
  constraint spo_stock_pkey PRIMARY KEY (kode_bahan)
);

-- keamanan
alter table public.spo_stock enable row level security;
drop policy if exists "spo_all_stock" on public.spo_stock;
create policy "spo_all_stock" on public.spo_stock for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_stock to authenticated;
