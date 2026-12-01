-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_dashboard as
 WITH f AS (
         SELECT spo_file_lines.no_spo,
            count(*) AS n_job,
            count(spo_file_lines.status_file) AS n_filled
           FROM spo_file_lines
          GROUP BY spo_file_lines.no_spo
        ), k AS (
         SELECT spo_kertas.no_spo,
            count(*) FILTER (WHERE (spo_kertas.status_kertas = 'KURANG'::text)) AS n_kurang
           FROM spo_kertas
          GROUP BY spo_kertas.no_spo
        ), b AS (
         SELECT spo_bp.no_spo,
            count(*) AS n_bp,
            count(*) FILTER (WHERE (spo_bp.status = 'diusulkan'::text)) AS n_ok
           FROM spo_bp
          GROUP BY spo_bp.no_spo
        ), x AS (
         SELECT m.no_spo,
            m.tgl_spo,
            m.nama_pemesan,
            m.nama_order,
            m.oplah,
            m.deadline,
                CASE
                    WHEN (COALESCE(f.n_filled, (0)::bigint) >= COALESCE(f.n_job, (0)::bigint)) THEN 'AMAN'::text
                    ELSE 'KURANG'::text
                END AS status_file,
                CASE
                    WHEN (COALESCE(k.n_kurang, (0)::bigint) = 0) THEN 'CUKUP'::text
                    ELSE 'KURANG'::text
                END AS status_kertas,
                CASE
                    WHEN COALESCE(meta.tidak_butuh, false) THEN 'AMAN'::text
                    WHEN ((COALESCE(b.n_bp, (0)::bigint) > 0) AND (b.n_bp = b.n_ok)) THEN 'AMAN'::text
                    ELSE 'KURANG'::text
                END AS status_bp,
            cp.catatan AS critical_point
           FROM (((((spo_master m
             LEFT JOIN f ON ((f.no_spo = m.no_spo)))
             LEFT JOIN k ON ((k.no_spo = m.no_spo)))
             LEFT JOIN b ON ((b.no_spo = m.no_spo)))
             LEFT JOIN spo_bp_meta meta ON ((meta.no_spo = m.no_spo)))
             LEFT JOIN spo_cp cp ON ((cp.no_spo = m.no_spo)))
        )
 SELECT no_spo,
    tgl_spo,
    nama_pemesan,
    nama_order,
    oplah,
    deadline,
    status_file,
    status_kertas,
    status_bp,
    critical_point,
        CASE
            WHEN ((status_file = 'AMAN'::text) AND (status_kertas = 'CUKUP'::text) AND (status_bp = 'AMAN'::text)) THEN 'COMPLETE'::text
            ELSE 'INCOMPLETE'::text
        END AS status_total
   FROM x;
