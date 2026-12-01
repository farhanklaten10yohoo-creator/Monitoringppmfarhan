-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.spo_kertas as
 WITH lines AS (
         SELECT d.no_spo,
            upper(btrim(COALESCE(d.jenis_pekerjaan, ''::text))) AS pkey,
            max(btrim(COALESCE(d.jenis_pekerjaan, ''::text))) AS pekerjaan,
            btrim(d.kode_bahan) AS kode_bahan,
            sum(COALESCE(d.kebutuhan, (0)::numeric)) AS kebutuhan
           FROM spo_data d
          WHERE (btrim(COALESCE(d.kode_bahan, ''::text)) <> ''::text)
          GROUP BY d.no_spo, (upper(btrim(COALESCE(d.jenis_pekerjaan, ''::text)))), (btrim(d.kode_bahan))
        ), ranked AS (
         SELECT l.no_spo,
            l.pkey,
            l.pekerjaan,
            l.kode_bahan,
            l.kebutuhan,
            m.tgl_spo,
            m.nama_pemesan,
            m.nama_order,
            m.oplah,
            m.deadline,
            row_number() OVER (PARTITION BY l.kode_bahan ORDER BY m.tgl_spo DESC NULLS LAST, l.no_spo DESC, l.pkey DESC) AS rn
           FROM (lines l
             JOIN spo_master m ON ((m.no_spo = l.no_spo)))
        ), j AS (
         SELECT r.no_spo,
            r.pkey,
            r.pekerjaan,
            r.kode_bahan,
            r.kebutuhan,
            r.tgl_spo,
            r.nama_pemesan,
            r.nama_order,
            r.oplah,
            r.deadline,
            r.rn,
            st.nama_bahan AS nama_kertas,
            st.satuan,
            st.aktual,
            st.bayangan,
            (st.kode_bahan IS NOT NULL) AS ada_stock,
            p.jenis,
            p.gsm,
            p.dim1,
            p.dim2
           FROM ((ranked r
             LEFT JOIN spo_stock st ON ((btrim(st.kode_bahan) = r.kode_bahan)))
             LEFT JOIN spo_stock_parsed p ON ((btrim(p.kode_bahan) = r.kode_bahan)))
        ), c AS (
         SELECT j.no_spo,
            j.pkey,
            j.pekerjaan,
            j.kode_bahan,
            j.kebutuhan,
            j.tgl_spo,
            j.nama_pemesan,
            j.nama_order,
            j.oplah,
            j.deadline,
            j.rn,
            j.nama_kertas,
            j.satuan,
            j.aktual,
            j.bayangan,
            j.ada_stock,
            j.jenis,
            j.gsm,
            j.dim1,
            j.dim2,
            (j.ada_stock AND (j.aktual >= j.kebutuhan) AND ((COALESCE(j.bayangan, (0)::numeric) >= (0)::numeric) OR (j.rn > 1))) AS aman_langsung,
            (EXISTS ( SELECT 1
                   FROM spo_stock_parsed rl
                  WHERE (rl.is_roll AND (j.dim1 IS NOT NULL) AND (rl.jenis = j.jenis) AND (rl.gsm = j.gsm) AND (rl.last_num = ANY (ARRAY[j.dim1, j.dim2])) AND (COALESCE(rl.aktual, (0)::numeric) > (0)::numeric)))) AS roll_ada
           FROM j
        )
 SELECT c.no_spo,
    c.tgl_spo,
    c.nama_pemesan,
    c.nama_order,
    c.oplah,
    c.deadline,
    c.pekerjaan,
    c.kode_bahan,
    c.nama_kertas,
    c.satuan,
    c.kebutuhan,
    c.aktual AS stock,
    c.bayangan,
        CASE
            WHEN c.aman_langsung THEN 'AMAN'::text
            WHEN c.roll_ada THEN 'STOCK ROLL AMAN'::text
            ELSE 'KURANG'::text
        END AS status_kertas,
    k.catatan AS keterangan
   FROM (c
     LEFT JOIN spo_ket_kertas k ON (((k.no_spo = c.no_spo) AND (k.pekerjaan = c.pkey) AND (k.kode_bahan = c.kode_bahan))));
