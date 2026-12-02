-- Tabel data tarikan sistem/gudang untuk Modul Monitoring Usia WIP.
-- Kunci unik: no_subrpo (karena baris Batal SPO memiliki No SPO tidak unik seperti OG/OL/PWJ).
-- Aman dijalankan berulang (if not exists / drop policy if exists).

create table if not exists public.wip_rows (
  no_subrpo text not null,
  tgl_rp date,
  no_spo text,
  nama_order text,
  oplah numeric,
  pemesan text,
  dateline_awal date,
  tgl_kertas_pertama date,
  penyerahan_awal date,
  penyerahan_akhir date,
  siap_kirim date,
  jml_siap_kirim_awal numeric,
  total_barang_jadi numeric,
  total_kirim numeric,
  status_closing text,
  is_active boolean not null default true,
  updated_at timestamp with time zone not null default now(),
  constraint wip_rows_pkey PRIMARY KEY (no_subrpo)
);

create index if not exists idx_wip_rows_spo ON public.wip_rows USING btree (no_spo);
create index if not exists idx_wip_rows_active ON public.wip_rows USING btree (is_active);

-- keamanan
alter table public.wip_rows enable row level security;
drop policy if exists "wip_all_rows" on public.wip_rows;
create policy "wip_all_rows" on public.wip_rows for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.wip_rows to authenticated;
