-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_bpcp as
 SELECT m.no_spo,
    m.tgl_spo,
    m.nama_pemesan,
    m.nama_order,
    m.oplah,
    m.deadline,
    COALESCE(b.n_bp, (0)::bigint) AS bp_total,
    COALESCE(b.n_ok, (0)::bigint) AS bp_diusulkan,
    COALESCE(meta.tidak_butuh, false) AS bp_tidak_butuh,
    cp.catatan AS critical_point
   FROM (((spo_master m
     LEFT JOIN ( SELECT spo_bp.no_spo,
            count(*) AS n_bp,
            count(*) FILTER (WHERE (spo_bp.status = 'diusulkan'::text)) AS n_ok
           FROM spo_bp
          GROUP BY spo_bp.no_spo) b ON ((b.no_spo = m.no_spo)))
     LEFT JOIN spo_bp_meta meta ON ((meta.no_spo = m.no_spo)))
     LEFT JOIN spo_cp cp ON ((cp.no_spo = m.no_spo)));
