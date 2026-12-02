-- =====================================================================
--  MODUL MONITORING USIA WIP  -  jalankan di Supabase > SQL Editor
--  Untuk database baru maupun lama. Aman dijalankan berulang kali.
-- =====================================================================

-- 1. TABEL DATA TARIKAN WIP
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

-- 2. TABEL PROGRES MANUAL WIP
-- Tabel progres manual & tindak lanjut Modul Monitoring Usia WIP.
-- Dipisah dari wip_rows agar editan di Web tidak hilang saat upload tarikan harian.
-- Aman dijalankan berulang (if not exists / drop policy if exists).

create table if not exists public.wip_progress (
  no_subrpo text not null,
  kategori_progres text,
  mesin_cetak_bm text,
  target_selesai date,
  target_ket text,
  detail_progres text,
  status_bm text,                 -- usang (diganti pic), dibiarkan agar data lama tidak hilang
  status_cover text,
  status_shbd text,
  status_isi text,
  catatan text,
  pengajuan_close boolean not null default false,
  updated_at timestamp with time zone not null default now(),
  constraint wip_progress_pkey PRIMARY KEY (no_subrpo)
);

alter table public.wip_progress add column if not exists pic text;
alter table public.wip_progress add column if not exists bm_diusulkan boolean not null default false;
alter table public.wip_progress add column if not exists urgent boolean not null default false;

-- keamanan
alter table public.wip_progress enable row level security;
drop policy if exists "wip_all_progress" on public.wip_progress;
create policy "wip_all_progress" on public.wip_progress for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.wip_progress to authenticated;
-- 3. VIEW MONITORING USIA WIP
drop view if exists public.wip_monitoring;

create view public.wip_monitoring as
 WITH hari_ini AS (
   SELECT ((now() AT TIME ZONE 'Asia/Jakarta'::text))::date AS d
 )
 SELECT
   r.no_subrpo, r.tgl_rp, r.no_spo, r.nama_order, r.oplah, r.pemesan,
   r.dateline_awal, r.tgl_kertas_pertama, r.penyerahan_awal, r.penyerahan_akhir,
   r.siap_kirim, r.jml_siap_kirim_awal, r.total_barang_jadi, r.total_kirim,
   r.status_closing, r.is_active,
   COALESCE(r.tgl_kertas_pertama, r.tgl_rp) AS tgl_acuan_umur,
   CASE
     WHEN r.tgl_kertas_pertama IS NOT NULL THEN 'KERTAS'::text
     WHEN r.tgl_rp IS NOT NULL THEN 'RP'::text
     ELSE NULL::text
   END AS sumber_umur,
   CASE
     WHEN COALESCE(r.tgl_kertas_pertama, r.tgl_rp) IS NOT NULL
     THEN GREATEST(0, (h.d - COALESCE(r.tgl_kertas_pertama, r.tgl_rp)))
     ELSE 0
   END AS umur_wip,
   CASE
     WHEN COALESCE(r.tgl_kertas_pertama, r.tgl_rp) IS NULL THEN 'TANPA TANGGAL'::text
     WHEN (h.d - COALESCE(r.tgl_kertas_pertama, r.tgl_rp)) > 365 THEN '> 365 HARI'::text
     WHEN (h.d - COALESCE(r.tgl_kertas_pertama, r.tgl_rp)) > 180 THEN '181-365 HARI'::text
     WHEN (h.d - COALESCE(r.tgl_kertas_pertama, r.tgl_rp)) > 90  THEN '91-180 HARI'::text
     WHEN (h.d - COALESCE(r.tgl_kertas_pertama, r.tgl_rp)) >= 60 THEN '60-90 HARI'::text
     ELSE '< 60 HARI'::text
   END AS tier_usia,
   (COALESCE(r.total_barang_jadi, 0::numeric) - COALESCE(r.oplah, 0::numeric)) AS kekurangan_bj,
   CASE
     WHEN COALESCE(r.oplah, 0::numeric) > 0::numeric
     THEN ROUND((GREATEST(0::numeric, COALESCE(r.oplah, 0::numeric) - COALESCE(r.total_barang_jadi, 0::numeric)) / r.oplah) * 100::numeric, 2)
     ELSE 0::numeric
   END AS persen_kurang,
   GREATEST(0::numeric, COALESCE(r.total_barang_jadi, 0::numeric) - COALESCE(r.total_kirim, 0::numeric)) AS stok_belum_kirim,
   p.kategori_progres, p.mesin_cetak_bm, p.target_selesai, p.target_ket, p.detail_progres,
   p.pic,
   COALESCE(p.bm_diusulkan, false) AS bm_diusulkan,
   p.status_cover, p.status_shbd, p.status_isi,
   p.catatan,
   COALESCE(p.urgent, false) AS urgent,
   COALESCE(p.pengajuan_close, false) AS pengajuan_close,
   p.updated_at AS progress_updated_at,
   r.updated_at AS row_updated_at
 FROM public.wip_rows r
 CROSS JOIN hari_ini h
 LEFT JOIN public.wip_progress p ON p.no_subrpo = r.no_subrpo;

grant select on public.wip_monitoring to authenticated;

