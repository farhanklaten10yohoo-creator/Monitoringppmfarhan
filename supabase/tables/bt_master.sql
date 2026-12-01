-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.bt_master (
  id uuid not null default gen_random_uuid(),
  kategori_id uuid not null,
  seq integer not null,
  kode_barang text not null,
  nama_barang text not null,
  satuan text not null,
  ukuran text,
  created_at timestamp with time zone not null default now(),
  constraint bt_master_pkey PRIMARY KEY (id),
  constraint bt_master_kategori_id_seq_key UNIQUE (kategori_id, seq),
  constraint bt_master_kode_barang_key UNIQUE (kode_barang),
  constraint bt_master_kategori_id_fkey FOREIGN KEY (kategori_id) REFERENCES bt_kategori(id)
);

-- keamanan
alter table public.bt_master enable row level security;
drop policy if exists "bt_all_master" on public.bt_master;
create policy "bt_all_master" on public.bt_master for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.bt_master to authenticated;
