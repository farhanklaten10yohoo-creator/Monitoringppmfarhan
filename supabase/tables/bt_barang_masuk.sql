-- Dibuat dari ekspor metadata database Supabase (1 Des 2026): kolom, constraint, default, index, RLS, dan policy.
-- Aman dijalankan berulang (if not exists / drop policy if exists).
-- Catatan grant: aplikasi hanya butuh SELECT/INSERT/UPDATE/DELETE untuk user login (peran authenticated); peran anon tidak diberi akses.

create table if not exists public.bt_barang_masuk (
  id uuid not null default gen_random_uuid(),
  tanggal date not null default ((now() AT TIME ZONE 'Asia/Jakarta'::text))::date,
  no_inputan text not null,
  no_spo text not null,
  kode_barang text not null,
  jumlah numeric not null,
  nama_order text,
  pemesan text,
  created_by uuid default auth.uid(),
  created_at timestamp with time zone not null default now(),
  constraint bt_barang_masuk_pkey PRIMARY KEY (id),
  constraint bt_barang_masuk_no_inputan_key UNIQUE (no_inputan),
  constraint bt_barang_masuk_kode_barang_fkey FOREIGN KEY (kode_barang) REFERENCES bt_master(kode_barang),
  constraint bt_barang_masuk_jumlah_check CHECK ((jumlah > (0)::numeric))
);

create index if not exists idx_btm_kode ON public.bt_barang_masuk USING btree (kode_barang);

create index if not exists idx_btm_spo ON public.bt_barang_masuk USING btree (no_spo);

-- keamanan
alter table public.bt_barang_masuk enable row level security;
drop policy if exists "bt_all_masuk" on public.bt_barang_masuk;
create policy "bt_all_masuk" on public.bt_barang_masuk for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.bt_barang_masuk to authenticated;
