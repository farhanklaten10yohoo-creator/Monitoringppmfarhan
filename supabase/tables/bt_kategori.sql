-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.bt_kategori (
  id uuid not null default gen_random_uuid(),
  urutan integer not null,
  kode text not null,
  nama text not null,
  created_at timestamp with time zone not null default now(),
  constraint bt_kategori_pkey PRIMARY KEY (id),
  constraint bt_kategori_kode_key UNIQUE (kode),
  constraint bt_kategori_nama_key UNIQUE (nama),
  constraint bt_kategori_urutan_key UNIQUE (urutan)
);

-- keamanan
alter table public.bt_kategori enable row level security;
drop policy if exists "bt_all_kategori" on public.bt_kategori;
create policy "bt_all_kategori" on public.bt_kategori for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.bt_kategori to authenticated;
