-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.sumda_rows (
  no_spo text not null,
  no_sp text not null default ''::text,
  tgl_spo date,
  deadline date,
  pemesan text,
  nama_order text,
  oplah numeric,
  jumlah_pesanan_raw text,
  barang_jadi numeric,
  kirim numeric,
  kl_kirim numeric,
  kl_oplah numeric,
  sisa_stok numeric,
  updated_at timestamp with time zone not null default now(),
  constraint sumda_rows_pkey PRIMARY KEY (no_spo, no_sp)
);

create index if not exists idx_sumda_deadline ON public.sumda_rows USING btree (deadline);

-- keamanan
alter table public.sumda_rows enable row level security;
drop policy if exists "auth_all_sumda" on public.sumda_rows;
create policy "auth_all_sumda" on public.sumda_rows for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.sumda_rows to authenticated;
