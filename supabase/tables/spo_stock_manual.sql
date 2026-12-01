-- Tabel pendamping untuk menyimpan kode bahan & nama kertas yang ditambahkan manual di Monitoring Kertas.
-- Tujuannya: saat user upload ulang file Excel Stock Kertas (spo_replace_stock), kode bahan manual
-- yang stoknya masih 0 (belum muncul di file Excel) tetap dipertahankan otomatis agar logika stock roll berjalan.
-- Aman dijalankan berulang (if not exists / drop policy if exists).

create table if not exists public.spo_stock_manual (
  kode_bahan text not null,
  nama_bahan text not null,
  updated_at timestamp with time zone not null default now(),
  constraint spo_stock_manual_pkey PRIMARY KEY (kode_bahan)
);

-- keamanan (RLS): hanya user yang sudah login (authenticated)
alter table public.spo_stock_manual enable row level security;
drop policy if exists "spo_all_stock_manual" on public.spo_stock_manual;
create policy "spo_all_stock_manual" on public.spo_stock_manual for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.spo_stock_manual to authenticated;

-- muat ulang skema API PostgREST supaya tabel langsung terbaca
notify pgrst, 'reload schema';
