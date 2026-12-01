-- Snapshot dari database Supabase (diekspor 1 Des 2026).
-- Jalankan di Supabase > SQL Editor untuk membuat atau menimpa view ini.

create or replace view public.bt_monitoring as
 SELECT m.no_spo,
    COALESCE(o.pemesan, max(m.pemesan)) AS pemesan,
    COALESCE(o.nama_order, max(m.nama_order)) AS nama_order,
    o.oplah,
    m.kode_barang,
    ms.nama_barang,
    sum(m.jumlah) AS jumlah_kedatangan,
    COALESCE(o.barang_jadi, (0)::numeric) AS digunakan,
    (o.oplah - sum(m.jumlah)) AS kekurangan,
    (sum(m.jumlah) - COALESCE(o.barang_jadi, (0)::numeric)) AS sisa_barang,
    k.nama AS jenis_barang,
    ms.satuan
   FROM (((bt_barang_masuk m
     JOIN bt_master ms ON ((ms.kode_barang = m.kode_barang)))
     JOIN bt_kategori k ON ((k.id = ms.kategori_id)))
     LEFT JOIN monitoring_orders o ON ((o.no_spo = m.no_spo)))
  GROUP BY m.no_spo, o.pemesan, o.nama_order, o.oplah, o.barang_jadi, m.kode_barang, ms.nama_barang, ms.satuan, k.nama;
