-- ===== MASTER KODE BAHAN (MONITORING KERTAS) =====
-- Jalankan di Supabase > SQL Editor. Aman dijalankan berulang kali.
--
-- Fungsi:
-- 1. Menyimpan daftar lengkap Kode Bahan + Nama Bahan (+ Jenis, Ukuran, Unit) secara permanen
--    di tabel public.spo_master_bahan. Data ini TIDAK terhapus saat rutin upload Stock Kertas.
-- 2. Angka stok (aktual, bayangan, status AMAN/KURANG, dan stok roll aktual > 0) tetap 100%
--    berasal dari tabel public.spo_stock (hasil upload rutin Monitoring Kertas).
-- 3. Jika suatu kode bahan stoknya 0 / tidak muncul di file upload Stock Kertas rutin,
--    view spo_kertas otomatis mengambil Nama Kertas & Satuan dari spo_stock_manual / spo_master_bahan
--    sekaligus tetap menjalankan logika pencocokan STOCK ROLL AMAN.

create table if not exists public.spo_stock_manual (
  kode_bahan text not null,
  nama_bahan text not null,
  updated_at timestamp with time zone not null default now(),
  constraint spo_stock_manual_pkey primary key (kode_bahan)
);

alter table public.spo_stock_manual enable row level security;
drop policy if exists "spo_all_stock_manual" on public.spo_stock_manual;
create policy "spo_all_stock_manual" on public.spo_stock_manual for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.spo_stock_manual to authenticated;

create table if not exists public.spo_master_bahan (
  kode_bahan  text not null,
  nama_bahan  text not null,
  jenis_bahan text,
  ukuran      text,
  satuan      text,
  updated_at  timestamp with time zone not null default now(),
  constraint spo_master_bahan_pkey primary key (kode_bahan)
);

alter table public.spo_master_bahan enable row level security;
drop policy if exists "spo_all_master_bahan" on public.spo_master_bahan;
create policy "spo_all_master_bahan" on public.spo_master_bahan for all to authenticated using (true) with check (true);
grant select, insert, update, delete on table public.spo_master_bahan to authenticated;
grant select on table public.spo_master_bahan to service_role;

-- View parsing nama kertas: gabungkan spo_stock (dengan angka stok asli) + fallback nama dari spo_stock_manual & spo_master_bahan (stok NULL)
create or replace view public.spo_stock_parsed as
WITH combined AS (
  SELECT
    btrim(s.kode_bahan) AS kode_bahan,
    COALESCE(NULLIF(btrim(s.nama_bahan), ''::text), NULLIF(btrim(man.nama_bahan), ''::text), NULLIF(btrim(mb.nama_bahan), ''::text)) AS nama_bahan,
    COALESCE(NULLIF(btrim(s.satuan), ''::text), NULLIF(btrim(mb.satuan), ''::text)) AS satuan,
    s.aktual,
    s.bayangan
  FROM public.spo_stock s
  LEFT JOIN public.spo_stock_manual man ON btrim(man.kode_bahan) = btrim(s.kode_bahan)
  LEFT JOIN public.spo_master_bahan mb ON btrim(mb.kode_bahan) = btrim(s.kode_bahan)
  UNION ALL
  SELECT
    btrim(man.kode_bahan) AS kode_bahan,
    btrim(man.nama_bahan) AS nama_bahan,
    NULLIF(btrim(mb.satuan), ''::text) AS satuan,
    NULL::numeric AS aktual,
    NULL::numeric AS bayangan
  FROM public.spo_stock_manual man
  LEFT JOIN public.spo_master_bahan mb ON btrim(mb.kode_bahan) = btrim(man.kode_bahan)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spo_stock s WHERE btrim(s.kode_bahan) = btrim(man.kode_bahan)
  )
  UNION ALL
  SELECT
    btrim(mb.kode_bahan) AS kode_bahan,
    btrim(mb.nama_bahan) AS nama_bahan,
    NULLIF(btrim(mb.satuan), ''::text) AS satuan,
    NULL::numeric AS aktual,
    NULL::numeric AS bayangan
  FROM public.spo_master_bahan mb
  WHERE NOT EXISTS (
    SELECT 1 FROM public.spo_stock s WHERE btrim(s.kode_bahan) = btrim(mb.kode_bahan)
  )
    AND NOT EXISTS (
      SELECT 1 FROM public.spo_stock_manual man WHERE btrim(man.kode_bahan) = btrim(mb.kode_bahan)
    )
)
SELECT
  kode_bahan,
  nama_bahan,
  satuan,
  aktual,
  bayangan,
  (nama_bahan ~* '\mroll\M'::text) AS is_roll,
  lower(btrim(regexp_replace(regexp_replace(nama_bahan, '\s+\d+([.,]\d+)?\s*gr\M.*$'::text, ''::text, 'i'::text), '\s+roll\M'::text, ''::text, 'i'::text))) AS jenis,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*gr\M'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS gsm,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)(?:\s+[a-z]+)?\s*$'::text, 'i'::text))[1], ','::text, '.'::text), ''::text))::numeric AS dim1,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)(?:\s+[a-z]+)?\s*$'::text, 'i'::text))[2], ','::text, '.'::text), ''::text))::numeric AS dim2,
  (NULLIF(replace((regexp_match(nama_bahan, '(\d+(?:[.,]\d+)?)\s*$'::text))[1], ','::text, '.'::text), ''::text))::numeric AS last_num
FROM combined;

-- View Monitoring Kertas: stok tetap 100% dari spo_stock, nama & satuan otomatis fallback ke spo_stock_parsed (manual / master)
create or replace view public.spo_kertas as
WITH lines AS (
  SELECT
    d.no_spo,
    upper(btrim(COALESCE(d.jenis_pekerjaan, ''::text))) AS pkey,
    max(btrim(COALESCE(d.jenis_pekerjaan, ''::text))) AS pekerjaan,
    btrim(d.kode_bahan) AS kode_bahan,
    sum(COALESCE(d.kebutuhan, (0)::numeric)) AS kebutuhan
  FROM public.spo_data d
  WHERE (btrim(COALESCE(d.kode_bahan, ''::text)) <> ''::text)
  GROUP BY d.no_spo, (upper(btrim(COALESCE(d.jenis_pekerjaan, ''::text)))), (btrim(d.kode_bahan))
), ranked AS (
  SELECT
    l.no_spo,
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
    JOIN public.spo_master m ON ((m.no_spo = l.no_spo)))
), j AS (
  SELECT
    r.no_spo,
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
    COALESCE(NULLIF(btrim(st.nama_bahan), ''::text), p.nama_bahan) AS nama_kertas,
    COALESCE(NULLIF(btrim(st.satuan), ''::text), p.satuan) AS satuan,
    st.aktual,
    st.bayangan,
    (st.kode_bahan IS NOT NULL) AS ada_stock,
    p.jenis,
    p.gsm,
    p.dim1,
    p.dim2
  FROM ((ranked r
    LEFT JOIN public.spo_stock st ON ((btrim(st.kode_bahan) = r.kode_bahan)))
    LEFT JOIN public.spo_stock_parsed p ON ((btrim(p.kode_bahan) = r.kode_bahan)))
), c AS (
  SELECT
    j.no_spo,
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
    (EXISTS (
      SELECT 1
      FROM public.spo_stock_parsed rl
      WHERE (rl.is_roll AND (j.dim1 IS NOT NULL) AND (rl.jenis = j.jenis) AND (rl.gsm = j.gsm) AND (rl.last_num = ANY (ARRAY[j.dim1, j.dim2])) AND (COALESCE(rl.aktual, (0)::numeric) > (0)::numeric))
    )) AS roll_ada
  FROM j
)
SELECT
  c.no_spo,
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
  LEFT JOIN public.spo_ket_kertas k ON (((k.no_spo = c.no_spo) AND (k.pekerjaan = c.pkey) AND (k.kode_bahan = c.kode_bahan))));

grant select on public.spo_stock_parsed, public.spo_kertas to authenticated, service_role;

-- muat ulang skema API PostgREST
notify pgrst, 'reload schema';
