-- =====================================================================
--  UPDATE MODUL WIP v2  -  jalankan SEKALI di Supabase > SQL Editor
--  (khusus untuk database yang SUDAH pernah menjalankan wip.sql versi pertama)
--  Menambah kolom: pic, bm_diusulkan, urgent  +  membuat ulang view wip_monitoring.
--  Data lama tetap aman. Aman dijalankan berulang.
-- =====================================================================

alter table public.wip_progress add column if not exists pic text;
alter table public.wip_progress add column if not exists bm_diusulkan boolean not null default false;
alter table public.wip_progress add column if not exists urgent boolean not null default false;

-- SPO yang dulu sudah punya isian status BM / komponen dianggap sudah diusulkan BM-nya
update public.wip_progress
   set bm_diusulkan = true
 where bm_diusulkan = false
   and (coalesce(nullif(status_bm, '-'), nullif(status_cover, '-'), nullif(status_shbd, '-'), nullif(status_isi, '-')) is not null);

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
