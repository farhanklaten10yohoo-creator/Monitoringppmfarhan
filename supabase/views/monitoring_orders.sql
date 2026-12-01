-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.monitoring_orders as
 WITH hari_ini AS (
         SELECT ((now() AT TIME ZONE 'Asia/Jakarta'::text))::date AS d
        ), s_last AS (
         SELECT DISTINCT ON (sumda_rows.no_spo) sumda_rows.no_spo,
            sumda_rows.pemesan,
            sumda_rows.nama_order,
            sumda_rows.oplah,
            sumda_rows.barang_jadi,
            sumda_rows.kl_kirim,
            sumda_rows.kl_oplah,
            sumda_rows.sisa_stok
           FROM sumda_rows
          ORDER BY sumda_rows.no_spo, sumda_rows.tgl_spo DESC NULLS LAST, sumda_rows.no_sp DESC
        ), s_agg AS (
         SELECT sumda_rows.no_spo,
            min(sumda_rows.tgl_spo) AS tgl_spo,
            max(sumda_rows.deadline) AS deadline,
            sum(sumda_rows.kirim) AS kirim,
            count(*) AS jumlah_sp
           FROM sumda_rows
          GROUP BY sumda_rows.no_spo
        ), p_rev AS (
         SELECT DISTINCT ON (ppic_rows.no_spo) ppic_rows.no_spo,
            ppic_rows.deadline_revisi
           FROM ppic_rows
          WHERE (ppic_rows.deadline_revisi IS NOT NULL)
          ORDER BY ppic_rows.no_spo, ppic_rows.tanggal_memo DESC NULLS LAST, ppic_rows.no_memo DESC
        ), p_dl AS (
         SELECT DISTINCT ON (ppic_rows.no_spo) ppic_rows.no_spo,
            ppic_rows.deadline
           FROM ppic_rows
          WHERE (ppic_rows.deadline IS NOT NULL)
          ORDER BY ppic_rows.no_spo, ppic_rows.tanggal_memo DESC NULLS LAST, ppic_rows.no_memo DESC
        ), base AS (
         SELECT l.no_spo,
            a.tgl_spo,
            COALESCE(a.deadline, pd.deadline) AS deadline,
            l.pemesan,
            l.nama_order,
            l.oplah,
            pr.deadline_revisi,
            l.barang_jadi,
            a.kirim,
            l.kl_kirim,
            l.kl_oplah,
            g.progress,
            g.keterangan,
            l.sisa_stok,
            a.jumlah_sp
           FROM ((((s_last l
             JOIN s_agg a ON ((a.no_spo = l.no_spo)))
             LEFT JOIN p_rev pr ON ((pr.no_spo = l.no_spo)))
             LEFT JOIN p_dl pd ON ((pd.no_spo = l.no_spo)))
             LEFT JOIN progress_orders g ON ((g.no_spo = l.no_spo)))
        )
 SELECT b.tgl_spo,
    b.no_spo,
    b.deadline,
    b.pemesan,
    b.nama_order,
    b.oplah,
    b.deadline_revisi,
    b.barang_jadi,
    b.kirim,
    b.kl_kirim,
    b.kl_oplah,
        CASE
            WHEN (b.deadline IS NULL) THEN NULL::text
            WHEN (b.deadline < h.d) THEN (('Terlewat '::text || (h.d - b.deadline)) || ' Hari'::text)
            WHEN (b.deadline = h.d) THEN 'Hari ini'::text
            ELSE ((b.deadline - h.d) || ' Hari lagi'::text)
        END AS status_dl,
    b.progress,
    b.keterangan,
    b.sisa_stok,
    b.jumlah_sp,
    (b.deadline - h.d) AS selisih_hari,
        CASE
            WHEN (b.no_spo ~~* '%PWSBY%'::text) THEN 'SURABAYA'::text
            WHEN (b.no_spo ~~* '%PWJ%'::text) THEN 'JAKARTA'::text
            WHEN (b.no_spo ~~* '%PWS%'::text) THEN 'SEMARANG'::text
            WHEN (b.no_spo ~~* '%PW%'::text) THEN 'PW SOLO'::text
            WHEN (b.no_spo ~~* '%EKS%'::text) THEN 'EKSPOR'::text
            WHEN (b.no_spo ~~* '%OL%'::text) THEN 'ORDER LUAR'::text
            WHEN ((b.no_spo ~~* '%OG%'::text) OR (b.no_spo ~~* '%OC%'::text)) THEN 'ORDER GRUB'::text
            WHEN ((b.no_spo ~~* '%PRO%'::text) OR (b.no_spo ~~* '%MUC%'::text)) THEN 'PROYEK'::text
            ELSE 'LAINNYA'::text
        END AS area_sales,
        CASE
            WHEN (b.nama_order ~~* '%BUKU TULIS%'::text) THEN 'BUKU TULIS'::text
            WHEN (b.nama_order ~~* '%HARDCOVER%'::text) THEN 'HARDCOVER'::text
            WHEN (b.nama_order ~* '\yMAP\y'::text) THEN 'MAP'::text
            WHEN (b.nama_order ~~* '%LEAFLET%'::text) THEN 'LEAFLET'::text
            ELSE 'GENERAL'::text
        END AS jenis_finishing,
        CASE
            WHEN (b.nama_order ~~* '%PROOF%'::text) THEN 'PROOF'::text
            ELSE 'REGULAR'::text
        END AS jenis_order
   FROM (base b
     CROSS JOIN hari_ini h);
