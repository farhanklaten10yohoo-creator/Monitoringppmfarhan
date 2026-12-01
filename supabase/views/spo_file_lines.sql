-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_file_lines as
 WITH p AS (
         SELECT spo_data.no_spo,
            upper(btrim(spo_data.jenis_pekerjaan)) AS pkey,
            max(btrim(spo_data.jenis_pekerjaan)) AS pekerjaan
           FROM spo_data
          WHERE (btrim(COALESCE(spo_data.jenis_pekerjaan, ''::text)) <> ''::text)
          GROUP BY spo_data.no_spo, (upper(btrim(spo_data.jenis_pekerjaan)))
        )
 SELECT m.no_spo,
    m.tgl_spo,
    m.nama_pemesan,
    m.nama_order,
    m.oplah,
    m.deadline,
    p.pekerjaan,
    f.status_order AS jenis_order,
    f.tgl_materi AS batas_materi,
    NULLIF(btrim(COALESCE(f.status_akhir, ''::text)), ''::text) AS status_file,
    f.name AS pic,
    k.catatan AS keterangan
   FROM (((p
     JOIN spo_master m ON ((m.no_spo = p.no_spo)))
     LEFT JOIN LATERAL ( SELECT x.no_subrpo,
            x.pekerjaan,
            x.no_spo,
            x.tgl_artwork,
            x.tgl_selesai2,
            x.tgl_materi,
            x.nama,
            x.nama_order,
            x.g_order,
            x.jml_hari,
            x.status_order,
            x.jns_order,
            x.halaman,
            x.no_fpms,
            x.status_akhir,
            x.nik_status_akhir,
            x.nama_lengkap,
            x.name,
            x.tgl_status_akhir,
            x.updated_at
           FROM spo_file x
          WHERE ((x.no_spo = p.no_spo) AND (x.pekerjaan = p.pkey))
          ORDER BY x.tgl_status_akhir DESC NULLS LAST
         LIMIT 1) f ON (true))
     LEFT JOIN spo_ket_file k ON (((k.no_spo = p.no_spo) AND (k.pekerjaan = p.pkey))));
